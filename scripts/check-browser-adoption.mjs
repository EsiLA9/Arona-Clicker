/**
 * Verify the built game, not a separately bundled fixture.
 * Prepare with `npm ci` and `npm run build`, then set ARONA_TEST_CHROME to a native
 * Chrome/Chromium executable and run from the repository root. Use --legacy
 * to exercise refusal, explicit cutover, and preservation of synthetic old data.
 * Use --field-trip-proof for the new formal Next gameplay-B route and real native-pointer/save proof.
 * Use --playground for the developer-only memory session and real grant button.
 * Use --author-move for the isolated author maintenance/move workflow.
 * Use --proof-story-replay-route for replay rejection and navigation on the mounted player UI.
 * Use --ui-ownership for the player modal and author theme focus/ownership.
 * Use --characters for the real Records collection and Character UI in a disposable developer game.
 * Use --area-demo for actual pointer clicks through the original authored AreaMap Demo.
 * Use --office-dev to run the normal office flow through the development catalog.
 * Use --author-dev or --author-production for the formal workbench and adoption flow.
 * Use --content-versions-proof[-dev] for the declaration version / mixed preparation proof.
 * Use --proof-author-analysis for the effective cross-file Story/Entry relation proof.
 * Use --retire-intent-proof [--retire-editor | --retire-parked] for live Tick retirement in production.
 * Use --editor-theme for real editor theme selection, exit, re-entry and reload.
 * Use --game-page-renderers-proof for actual player Next preference and Legacy route fallback.
 * Use --pack-adoption-ui for the ordinary data-pack application and restart confirmation.
 * This script launches its own localhost server and a fresh browser profile.
 */
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { access, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';

const port = Number(process.env.ARONA_TEST_PORT ?? '34619');
const browser = process.env.ARONA_TEST_CHROME;
if (!browser) throw new Error('Set ARONA_TEST_CHROME to Chrome or Chromium.');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid ARONA_TEST_PORT.');
const fieldTripProof=process.argv.includes('--field-trip-proof');
if(process.argv.includes('--gameplay-b-input-proof'))throw Error('The legacy AG-1 browser proof was retired. Use --field-trip-proof for the formal Next ruins route.');
const playground = process.argv.includes('--playground');
const areaDemo = process.argv.includes('--area-demo');
const characters = process.argv.includes('--characters');
const uiOwnership = process.argv.includes('--ui-ownership');
const storyReplayRoute = process.argv.includes('--proof-story-replay-route');
const authorMove = process.argv.includes('--author-move');
const officeDev = process.argv.includes('--office-dev');
const versionProofDev = process.argv.includes('--content-versions-proof-dev');
const versionProof = versionProofDev || process.argv.includes('--content-versions-proof') || process.argv.includes('--proof-author-analysis');
const retireProof = process.argv.includes('--retire-intent-proof');
const packAdoptionUi = process.argv.includes('--pack-adoption-ui');
const neoAffectorProof=process.argv.includes('--neo-affector-proof');
const picWorkbenchProof=process.argv.includes('--pic-workbench-proof');
const builtinPictureProof=process.argv.includes('--builtin-pics-proof');
const neoNaviProof = process.argv.includes('--neo-navi-proof');
const neoPackManager = process.argv.includes('--neo-pack-manager');
const gamePageRenderersProof = process.argv.includes('--game-page-renderers-proof');
const gameVisualRuntimeProof = process.argv.includes('--game-visual-runtime-proof');
const gameVisualResourceProof = process.argv.includes('--game-visual-resource-proof');
const themeProof = ['control','cold','baseline'].find(mode=>process.argv.includes('--theme-'+mode));
const nextTheme = process.argv.includes('--next-theme');
const extraThemeProof = ['consumers','locations','author','adoption','real-hover','controls','scope','selector','sample','native','ownership-audit','ownership-scale','button-geometry'].find(name=>process.argv.includes('--theme-'+name));
const editorTheme = nextTheme || process.argv.includes('--editor-theme');
const authorDev = process.argv.includes('--author-dev');
const authorProduction = process.argv.includes('--author-production');
const author = authorDev || authorProduction;
// Run normal game proof scenarios against a frozen production build instead of a live HMR tree.
const builtGame=process.argv.includes('--built-game');
if(builtGame && !gameVisualRuntimeProof)throw Error('--built-game requires a normal --game-visual-runtime-proof scenario');
const dev = neoAffectorProof || picWorkbenchProof || builtinPictureProof || neoNaviProof || neoPackManager || (!builtGame && gameVisualRuntimeProof && (process.env.ARONA_AREA_SERVICES_STAGE || process.env.ARONA_CONTACTS_STAGE || process.env.ARONA_FLOW_SCROLL_STAGE || process.env.ARONA_NATIVE_MOTION_STAGE || process.env.ARONA_RENDER_MANAGEMENT_STAGE || process.env.ARONA_INVENTORY_STAGE || process.env.ARONA_SHOP_STAGE || process.env.ARONA_GACHA_STAGE || process.env.ARONA_AREA_MAP_STAGE || process.env.ARONA_ATLAS_STAGE || process.env.ARONA_SETTINGS_STAGE || process.env.ARONA_SYSTEM_STAGE || process.env.ARONA_STORY_STAGE)) || gameVisualResourceProof || themeProof || extraThemeProof || nextTheme || playground || areaDemo || characters || uiOwnership || storyReplayRoute || authorMove || officeDev || authorDev || versionProofDev;
if ([neoAffectorProof,picWorkbenchProof,builtinPictureProof,neoNaviProof,neoPackManager, themeProof, extraThemeProof, playground, areaDemo, characters, uiOwnership, storyReplayRoute, authorMove, officeDev, authorDev, authorProduction, versionProof, retireProof, packAdoptionUi, gamePageRenderersProof, gameVisualRuntimeProof, gameVisualResourceProof, editorTheme, fieldTripProof, process.argv.includes('--legacy')].filter(Boolean).length > 1) throw new Error('Choose one browser scenario.');
if (!dev) await access('web-dist/src/ui/index.html');
await mkdir('.test-artifacts', { recursive: true });
const origin = 'http://127.0.0.1:' + port;
const profile = await mkdtemp(resolve(tmpdir(),'arona-test-browser-'));
const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js',...(gameVisualResourceProof ? ['--config','scripts/browser/game-visual-resource-fixture.config.ts'] : themeProof ? ['--config','scripts/browser/theme-guard.config.ts'] : (nextTheme||extraThemeProof) ? ['--config','scripts/browser/theme-preview.config.ts'] : []),...(dev ? [] : ['preview']),'--host','127.0.0.1','--port',String(port),'--strictPort'],
  { stdio: ['ignore','pipe','inherit'], env: { ...process.env, ARONA_THEME_PROOF:themeProof, ARONA_THEME_ADOPTION:extraThemeProof==='adoption'?'1':'0', BROWSER: 'none' } });
let previewLog = '';
let launchError;
preview.stdout.on('data', raw => {
  const fragment = raw.toString();
  previewLog = (previewLog + fragment).slice(-4000);
  process.stderr.write(fragment);
});
preview.once('error', error => { launchError = error; });
preview.once('exit', exit => { launchError = new Error('The isolated preview exited with code ' + exit); });
const launchChrome=()=>{
  const process=spawn(browser, ['--headless','--disable-gpu','--no-first-run','--window-size=1440,1000',
    '--remote-debugging-port=0','--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile, 'about:blank'],
    { stdio: ['ignore','ignore','ignore'] });
  process.once('error',error=>{launchError=error;});
  return process;
};
let chrome=launchChrome();
let ws;
const wait = async (fn, error, timeout=40000) => {
  const started = performance.now();
  let failed;
  while (performance.now()-started < timeout) {
    if (launchError) throw launchError;
    try { const value = await fn(); if (value) return value; } catch (err) { failed = err; }
    await sleep(60);
  }
  throw new Error(error, {cause:failed});
};
const watched = [];
const legacy = process.argv.includes('--legacy');
let dialogs = 0;
try {
  const debugging = (await wait(() => readFile(resolve(profile,'DevToolsActivePort'),'utf8'), 'chrome debugging not reached')).split('\n')[0];
  // Certain that this process actually started the preview before opening its tab.
  await wait(() => previewLog.includes(origin), 'the isolated preview did not start');
  await wait(async()=> (await fetch(origin + '/game')).ok, 'production preview miss');
  const tab = (await (await fetch('http://127.0.0.1:' + debugging + '/json/list')).json()).find(row => row.type === 'page');
  assert.ok(tab);
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done,fail) => { ws.addEventListener('open',done,{once:true});ws.addEventListener('error',fail,{once:true}); });
  const pending = new Map();
  let call = 0;
  let fileChooser;
  const receiveMessage=({data}) => {
    const message = JSON.parse(data);
    if (message.id) {
      const entry = pending.get(message.id); if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(Error(JSON.stringify(message.error))); else entry.ok(message.result);
    } else {
      if (message.method === 'Runtime.exceptionThrown' || message.method === 'Log.entryAdded') watched.push(message.params);
      if (message.method === 'Page.fileChooserOpened' && fileChooser) {
        fileChooser(message.params.backendNodeId); fileChooser = undefined;
      }
      if (message.method === 'Page.javascriptDialogOpening') {
        dialogs++;
        assert.match(message.params.message,/旧版数据/);
        void send('Page.handleJavaScriptDialog',{accept: dialogs > 1});
      }
    }
  };
  ws.addEventListener('message',receiveMessage);
  const send = (method, params={}) => new Promise((ok,reject) => {
    const id=++call;
    const timer = setTimeout(() => {
      if (pending.delete(id)) reject(new Error(`Chromium did not reply to ${method}`));
    }, ['controls','ownership-audit','ownership-scale','button-geometry'].includes(extraThemeProof)||process.env.ARONA_ATLAS_STAGE?60000:6000);
    pending.set(id,{ok: value => { clearTimeout(timer); ok(value); },
      reject: error => { clearTimeout(timer); reject(error); }});
    ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate = async expression => {
    const value = await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if (value.exceptionDetails) throw Error(value.exceptionDetails.exception?.description ?? JSON.stringify(value.exceptionDetails));
    return value.result.value;
  };
  const ready = async (priorNavigation) => {
    const newRealm = priorNavigation === undefined ? '' : 'performance.timeOrigin !== ' + JSON.stringify(priorNavigation) + ' && ';
    try {
      await wait(() => evaluate(newRealm + "!globalThis.__game && !!globalThis.__ui && !document.querySelector('#startup-shell')"),
        'production game startup did not finish');
    } catch(error) {
      console.error('PAGE', await evaluate('document.body.innerText.slice(0,3500)'));
      console.error('STARTUP DIAGNOSTICS', await evaluate("document.querySelector('#startup-diagnostics')?.textContent"));
      console.error('WATCHED', JSON.stringify(watched).slice(0,8000));
      throw error;
    }
  };
  // The preference proof must exercise a real process exit, not merely a reload
  // or another tab. Keep only this runner's disposable user-data-dir.
  const restartBrowser=async()=>{
    const previous=chrome, oldPid=previous.pid;
    assert.equal(pending.size,0,'outstanding CDP requests before browser restart');
    ws.send(JSON.stringify({id:2147483646,method:'Browser.close'}));
    await wait(()=>previous.exitCode!==null||previous.signalCode!==null,'old test Chrome did not exit',12000);
    ws.close();
    await rm(resolve(profile,'DevToolsActivePort'),{force:true});
    chrome=launchChrome();
    const port=(await wait(()=>readFile(resolve(profile,'DevToolsActivePort'),'utf8'),'reopened Chrome debugging not reached')).split('\n')[0];
    const nextTab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(row=>row.type==='page'),'reopened Chrome tab missing');
    ws=new WebSocket(nextTab.webSocketDebuggerUrl);
    await new Promise((done,fail)=>{ws.addEventListener('open',done,{once:true});ws.addEventListener('error',fail,{once:true});});
    ws.addEventListener('message',receiveMessage);
    await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
    await send('Page.navigate',{url:origin+'/game'});
    await ready();
    assert.notEqual(chrome.pid,oldPid,'browser process was not replaced');
    return {oldPid,newPid:chrome.pid,oldExited:previous.exitCode!==null||previous.signalCode!==null,sameProfile:true};
  };
  const snapshot = `async () => {
    const db = await new Promise((yes,no) => {
      const r = indexedDB.open('arona-clicker-engine'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error);
    });
    try {
      const row = await new Promise((yes,no) => { const r = db.transaction('progress','readonly').objectStore('progress').get('current');
        r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
      const checkpoint = row.checkpoint; const world = checkpoint.worlds.find(x=> x.worldProgressId === checkpoint.selection.worldProgressId);
      return { adoptionId: row.adoptionId, save: row.saveRevision, version: checkpoint.version, mode: checkpoint.clock.mode,
        selection: checkpoint.selection, persistedFrames:world?.totalFrames ?? 0, liveFrames:__ui.game.state.totalFrames,
        active: __ui.game.state.activeInit, running: __ui.game.running,
        hasSave: Boolean(row.adoptionId), roots: (await indexedDB.databases()).map(x=>x.name),
        foundLegacy: localStorage.getItem('acprogram_save') != null, asset: __ui.game.pics.urlOf('base:avatar(pic):hoshino')?.slice(0,22) };
    } finally { db.close(); }
  }`;
  const read = () => evaluate('(' + snapshot + ')()');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  if (legacy) {
    await send('Page.navigate',{url:origin + '/'});
    await wait(() => evaluate('location.origin === ' + JSON.stringify(origin) + ' && document.readyState !== "loading"'), 'portal navigation missing');
    await evaluate(`(async () => {
      localStorage.setItem('acprogram_save','legacy-raw-marker');
      await new Promise((yes,no)=> {
        const r=indexedDB.open('arona-clicker',2);
        r.onupgradeneeded=() => r.result.createObjectStore('pack-snapshots').put('legacy-blob-marker','current');
        r.onsuccess=()=>{r.result.close();yes()};r.onerror=()=>no(r.error);
      });
    })()`);
  }
  const url = '/game' + (playground || characters ? '?devConsole=gameplay-b' : areaDemo ? '?areaMapDemo=1' : '');
  const proof = themeProof && await import('./browser/theme-independence.mjs');
  if (proof) await send('Page.addScriptToEvaluateOnNewDocument',{source:proof.bootstrap(themeProof)});
  await send('Page.navigate',{url:origin + url});
  if (legacy) {
    await wait(() => dialogs === 1 && evaluate(`document.querySelector('#startup-shell')?.dataset.state === 'error' && document.body?.textContent.includes('未建立新游戏。旧数据库保留原样。')`), 'declining the clean cutover did not block startup');
    assert.equal(await evaluate("Boolean(globalThis.__ui)"),false);
    const previous = await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});
    await ready(previous);
  } else if (!themeProof) await ready();
  const clickVisible = async selector => {
      const point = await wait(() => evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el || el.matches(':disabled,[aria-disabled=true]')) return null;
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        return hit === el || el.contains(hit) ? { x, y } : null;
      })()`), 'No visible, hit-testable control: ' + selector);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  };
  if (neoAffectorProof) {
    const {runNeoAffectorProof}=await import('./browser/neo-affector-proof.mjs');
    await runNeoAffectorProof({send,evaluate,wait,clickVisible,watched});
  } else if (picWorkbenchProof) {
    const {runPicWorkbenchProof}=await import('./browser/pic-workbench-proof.mjs');
    await runPicWorkbenchProof({send,evaluate,wait,clickVisible,watched});
  } else if (builtinPictureProof) {
    const {runBuiltinPictureProof}=await import('./browser/builtin-pics-proof.mjs');
    await runBuiltinPictureProof({send,evaluate,wait,clickVisible});
  } else if (neoNaviProof) {
    const {runNeoNavi}=await import('./browser/neo-navi-proof.mjs');
    await runNeoNavi({send,evaluate,wait,clickVisible,watched});
  } else if (neoPackManager) {
    const {runNeoPackManager} = await import('./browser/neo-pack-manager-proof.mjs');
    await runNeoPackManager({send,evaluate,wait,clickVisible,ready,watched});
  } else if (proof) {
    await proof.run(themeProof,{send,evaluate,wait,clickVisible,watched});
  } else if (extraThemeProof) {
    const run=extraThemeProof==='button-geometry'?(await import('./browser/theme-button-geometry-proof.mjs')).runThemeButtonGeometryProof:
      extraThemeProof==='ownership-scale'?(await import('./browser/theme-ownership-scale.mjs')).runThemeOwnershipScale:
      extraThemeProof==='ownership-audit'?(await import('./browser/theme-ownership-audit.mjs')).runThemeOwnershipAudit:
      extraThemeProof==='sample'?(await import('./browser/theme-0746-sample-proof.mjs')).runThemeSampleProof:
      extraThemeProof==='native'?(await import('./browser/theme-native-follow-proof.mjs')).runNativeFollowProof:
      extraThemeProof==='selector'?(await import('./browser/theme-selector-paint-proof.mjs')).verifySelectorPaint:
      extraThemeProof==='controls'?(await import('./browser/theme-control-proof.mjs')).runThemeControlProof:
      extraThemeProof==='scope'?(await import('./browser/theme-scope-proof.mjs')).runThemeScopeProof:
      extraThemeProof==='real-hover'?(await import('./browser/theme-real-hover.mjs')).verifyRealHover:
      extraThemeProof==='adoption'?(await import('./browser/theme-repair-proof.mjs')).verifyThemeAdoption:
      extraThemeProof==='consumers'?(await import('./browser/theme-consumer-proof.mjs')).runThemeConsumerProof:
      extraThemeProof==='locations'?(await import('./browser/theme-location-proof.mjs')).runThemeLocationProof:
        (await import('./browser/theme-author-proof.mjs')).runThemeAuthorProof;
    const receiveFileChooser=()=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('real file chooser did not open')),10000);
      fileChooser=node=>{clearTimeout(timer);resolve(node);};
    });
    await run({send,evaluate,wait,clickVisible,ready,watched,read,receiveFileChooser});
  } else if (uiOwnership) {
    const { runUiOwnershipProof } = await import('./browser/ui-ownership-proof.mjs');
    await runUiOwnershipProof({send, evaluate, wait, clickVisible, watched}).catch(async error => {
      console.error('UI OWNERSHIP PAGE:', await evaluate('document.body.innerText.slice(0, 4500)').catch(String));
      throw error;
    });
  } else if (authorMove) {
    const { runAuthorMoveShortlistProof } = await import('./browser/author-move-shortlist-proof.mjs');
    await runAuthorMoveShortlistProof({send, evaluate, wait, clickVisible, watched});
  } else if (storyReplayRoute) {
    const { runStoryReplayRouteProof } = await import('./browser/story-replay-route-proof.mjs');
    await runStoryReplayRouteProof({send, evaluate, wait, clickVisible, watched});
  } else if (versionProof || retireProof) {
    const receiveFileChooser = () => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The real file chooser did not open')), 10000);
      fileChooser = node => { clearTimeout(timer); resolve(node); };
    });
    const run = retireProof ? (await import('./browser/retire-intent-proof.mjs')).runRetireIntentProof
      : (await import('./browser/content-versions-proof.mjs')).runContentVersionsProof;
    await run({ send, evaluate, wait, clickVisible, ready, read, profile, receiveFileChooser, watched,
      baselineOnly: process.argv.includes('--proof-baseline'), conflictOnly: process.argv.includes('--proof-conflict'),
      edited: process.argv.includes('--retire-editor'), parked: process.argv.includes('--retire-parked'), expectStale: process.argv.includes('--retire-expect-stale'),
      origin, debugging }).catch(async error => {
      console.error('CONTENT PROOF PAGE:', await evaluate('document.body.innerText.slice(-6000)').catch(String));
      console.error('CONTENT PROOF EXCEPTIONS:', watched.filter(row => row.exceptionDetails).map(row=>({ ...row, exceptionDetails: row.exceptionDetails.exception?.description ?? row.exceptionDetails })));
      throw error;
    });
  } else if (editorTheme) {
    const { runEditorThemeProof } = await import('./browser/editor-theme-proof.mjs');
    await runEditorThemeProof({ send, evaluate, wait, clickVisible, ready, watched });
  } else if (gameVisualResourceProof) {
    if(process.env.ARONA_NATIVE_MOTION_STAGE){
      const {runGameNativeMotionProof}=await import('./browser/game-native-motion-proof.mjs');
      await runGameNativeMotionProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_VISUAL_LAYER_FIXTURE==='1'){
      const {runGameVisualLayerProof}=await import('./browser/game-visual-layer-proof.mjs');
      await runGameVisualLayerProof({send,evaluate,wait,clickVisible,watched});
    }else{
      const {runGameVisualResourceProof}=await import('./browser/game-visual-resource-proof.mjs');
      await runGameVisualResourceProof({send,evaluate,wait,clickVisible,watched});
    }
  } else if (gameVisualRuntimeProof) {
    if(process.env.ARONA_STORY_STAGE){
      const {runGameStoryProof}=await import('./browser/game-story-proof.mjs');
      await runGameStoryProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_SYSTEM_STAGE){
      const {runGameSystemProof}=await import('./browser/game-system-proof.mjs');
      const receiveFileChooser=()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('real file chooser did not open')),10000);fileChooser=node=>{clearTimeout(timer);resolve(node)}});
      await runGameSystemProof({send,evaluate,wait,clickVisible,watched,readSave:read,receiveFileChooser});
    }else if(process.env.ARONA_SETTINGS_STAGE){
      const {runGameSettingsProof}=await import('./browser/game-settings-proof.mjs');
      await runGameSettingsProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_ATLAS_STAGE){
      const {runGameAtlasProof}=await import('./browser/game-atlas-proof.mjs');
      await runGameAtlasProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_AREA_MAP_STAGE){
      const {runGameAreaMapProof}=await import('./browser/game-area-map-proof.mjs');
      await runGameAreaMapProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_GACHA_STAGE){
      const {runGameGachaProof}=await import('./browser/game-gacha-proof.mjs');
      await runGameGachaProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_SHOP_STAGE){
      const {runGameShopProof}=await import('./browser/game-shop-proof.mjs');
      await runGameShopProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_INVENTORY_STAGE){
      const {runGameInventoryProof}=await import('./browser/game-inventory-proof.mjs');
      await runGameInventoryProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_RENDER_MANAGEMENT_STAGE){
      const {runGameRenderManagementProof}=await import('./browser/game-render-management-proof.mjs');
      await runGameRenderManagementProof({send,evaluate,wait,clickVisible,watched});
    }else
    if(process.env.ARONA_NATIVE_MOTION_STAGE){
      const {runGameNativeMotionProof}=await import('./browser/game-native-motion-proof.mjs');
      await runGameNativeMotionProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_FLOW_SCROLL_STAGE){
      const {runGameFlowScrollProof}=await import('./browser/game-flow-scroll-proof.mjs');
      await runGameFlowScrollProof({send,evaluate,wait,clickVisible,watched,ready,readSave:read});
    }else if(process.env.ARONA_CONTACTS_STAGE){
      const {runGameContactsProof}=await import('./browser/game-contacts-proof.mjs');
      await runGameContactsProof({send,evaluate,wait,clickVisible,watched});
    }else if(process.env.ARONA_AREA_SERVICES_STAGE){
      const {runGameAreaServicesProof}=await import('./browser/game-area-services-proof.mjs');
      await runGameAreaServicesProof({send,evaluate,wait,clickVisible,watched});
    }else{
      const {runGameVisualRuntimeProof}=await import('./browser/game-visual-runtime-proof.mjs');
      await runGameVisualRuntimeProof({send,evaluate,wait,clickVisible,watched});
    }
  } else if (gamePageRenderersProof) {
    const { runGamePageRenderersProof } = await import('./browser/game-page-renderers-proof.mjs');
    await runGamePageRenderersProof({ send, evaluate, wait, clickVisible, ready, readSave:read, restartBrowser, watched });
  } else if (packAdoptionUi) {
    const { runAdoptionUiProof } = await import('./browser/adoption-ui-proof.mjs');
    await runAdoptionUiProof({ send, evaluate, wait, clickVisible, read, ready, watched }).catch(async error => {
      console.error('PACK ADOPTION PAGE:', await evaluate('document.body.innerText.slice(-4500)').catch(String));
      throw error;
    });
  } else if (author) {
    const office = 'base:init:schale_office';
    await clickVisible('[data-init-select="' + office + '"]');
    await clickVisible('[data-init-purchase="' + office + '"]');
    await wait(() => evaluate("__ui.game.state.unlockedInits.includes('base:init:schale_office')"), 'the first lobby click did not work');
    await clickVisible('[data-init="' + office + '"]:not([data-init-confirm])');
    await clickVisible('[data-init="' + office + '"][data-init-confirm]');
    await wait(() => evaluate("__ui.game.state.activeInit === 'base:init:schale_office'"), 'the office did not start');
    await evaluate('(async () => { __ui.commands.stop(); await __ui.host.progress.persistProgress(); })()');
    const published = await evaluate("[...__ui.host.packs.getRunningPackSources()].map(row => [row.modName,row.version])");
    assert.deepEqual(published,
      [['base','1.0.3'],['gameplay-b','1.0.0'],['addition-test','0.1.0'],['area-achievement-demo','1.0.0']]);
    assert.equal(await evaluate('Boolean(__ui.workbenchContentRuntime && __ui.host.adoption?.mode === "formal")'), true,
      'The actual product startup did not attach authorship to the formal application.');

    const back = '[data-editor-workspace-action="back"]';
    const enter = async () => {
      await clickVisible('#world-editor-launch');
      await wait(() => evaluate("!!document.querySelector('[data-editor-workspace]')"), 'World did not enter the workbench');
      if (!await evaluate("Boolean(document.querySelector('[data-editor-workspace-action=back]'))")) {
        await clickVisible('[data-editor-workspace-action="mode"]');
      }
    };
    const leave = () => wait(() => evaluate("!document.querySelector('[data-editor-workspace]')"), 'the actual workbench did not return');
    const initial = await read();
    assert.deepEqual(initial.roots, ['arona-clicker-engine']);
    assert.equal(initial.hasSave, true);
    await evaluate(`(() => {
      if (!__ui.legacyAuthoringRetired || !__ui.workbenchContentRuntime.workingCopies.available)
        throw new Error('Formal author store is unavailable or legacy authoring is still active');
      window.worldProof = [];
      document.addEventListener('click', function observe(event) {
        if (event.target.closest('#world-editor-launch, [data-editor-workspace-action="back"]')) {
          window.worldProof.push(event.isTrusted);
          if (window.worldProof.length === 2) document.removeEventListener('click', observe, true);
        }
      }, true);
    })()`);
    await enter();
    const layout = () => evaluate("document.querySelector('[data-editor-workspace]')?.dataset.editorWorkspaceView");
    const initialLayout = await layout();
    assert.equal(await evaluate("Boolean(document.querySelector('[data-editor-workspace-action=toggle-focus]'))"), false);
    const ribbon = '.editor-workspace__ribbon';
    const ribbonControls = () => evaluate(`[...document.querySelectorAll('${ribbon} button:not([data-editor-ribbon-toggle]):not([popovertarget^="editor-ribbon-choices-"]):not([data-author-version-clear]), ${ribbon} select')].map(el =>
      el.dataset.editorWorkspaceAction || el.dataset.authoringAction || el.dataset.editorAction || 'view')`);
    const coreControls = ['return-location','duplicate','theme','back'];
    assert.deepEqual(await ribbonControls(), coreControls, 'World should no longer duplicate the left tree commands in Ribbon');
    const backToLocation = '[data-editor-workspace-action="return-location"]';
    const locateType = '[data-editor-tab][data-current="true"] [data-editor-location="type"]';
    const locatePath = '[data-editor-tab][data-current="true"] [data-editor-location="path"]';
    // Open one actual nested World entity, then collapse its parent by pointer.
    const opener = '[data-world-tree] li:has(> ul > li > .editor-directory-heading [data-editor-explorer-action="open"])';
    const toggle = ' > .editor-directory-heading > [data-editor-expand]';
    if (!await evaluate(`document.querySelector(${JSON.stringify(opener + toggle)})?.getAttribute('aria-expanded') === 'true'`)) {
      await clickVisible(opener + toggle);
    }
    await clickVisible(opener + ' > ul:not([hidden]) > li > .editor-directory-heading [data-editor-explorer-action="open"]');
    const parent = '[data-world-tree] li:has(> ul > li[data-active-resource="true"])' + toggle;
    const readExpansion = () => evaluate(`document.querySelector(${JSON.stringify(parent)})?.getAttribute('aria-expanded')`);
    if (await readExpansion() === 'false') await clickVisible(parent);
    await clickVisible(parent);
    assert.equal(await readExpansion(), 'false');
    const memory = () => evaluate(`(() => { const { expandedOverrides, searchExpandedOverrides } =
      __ui.editor.workbench.explorer.snapshot('world'); return { expandedOverrides, searchExpandedOverrides }; })()`);
    const beforeLocate = await memory();
    await send('Emulation.setDeviceMetricsOverride', { width:680, height:800, deviceScaleFactor:1, mobile:false });
    await clickVisible(locateType);
    assert.equal(await readExpansion(), 'true');
    assert.equal(await evaluate("Boolean(document.activeElement.closest('[data-editor-reveal-target]'))"), true);
    assert.deepEqual(await memory(), beforeLocate);
    assert.equal(await layout(), initialLayout);
    await clickVisible(backToLocation);
    assert.equal(await readExpansion(), 'false');
    assert.equal(await layout(), initialLayout);
    await send('Emulation.clearDeviceMetricsOverride');

    await clickVisible(locatePath);
    assert.equal(await evaluate('__ui.editor.workbench.activeExplorerType'), 'datapacks');
    assert.equal(await evaluate("Boolean(document.activeElement.closest('[data-editor-reveal-target]'))"), true);
    await clickVisible(backToLocation);
    assert.equal(await evaluate('__ui.editor.workbench.activeExplorerType'), 'world');
    assert.equal(await readExpansion(), 'false');
    assert.deepEqual(await memory(), beforeLocate);
    assert.equal(await evaluate("Boolean(__ui.editor.workbench.explorer.snapshot('datapacks').reveal)"), false);
    await clickVisible(back);
    await leave();
    const plain = await read();
    assert.equal(plain.adoptionId, initial.adoptionId);
    assert.equal(plain.save, initial.save);
    assert.deepEqual(plain.selection, initial.selection);
    assert.deepEqual(await evaluate('window.worldProof'), [true, true]);
    await evaluate('delete window.worldProof');

    // Set up author r0/r1 in the fresh profile. No page objects or dependencies
    // are replaced. Buttons below execute the actual /game action paths.
    const seeded = await evaluate(`(async () => {
      const { host } = __ui;
      const result = await host.packs.createEmptyAuthorEditingPack({ modId: 'native-author', versionId: '1' });
      if (!result.ok) throw Error(result.message);
      const id = result.packRecordId;
      const root = host.packs.getPackConfiguration();
      const view = await host.author.openAuthoringWorkingView(id);
      const stamp = host.author.workingCopies.savedStamp(id);
      const applied = await host.adoption.applySaved({ ...root, enabledIds: [...root.enabledIds, id] }, [stamp]);
      if (!applied.ok) throw Error(applied.message);
      const path = 'items/material.json';
      const text = JSON.stringify({ items: [{ id: 'native-author:item:material', name:'原生作者 r1', description:'',
        maxStack:99, rarity:'common', type:'material' }] });
      const originalStory = [...__ui.game.registry.stories.values()][0];
      const historicalStory = 'native-author:story:version_story';
      const historicalEntry = 'native-author:activestory:version_entry';
      const externalEntry = 'native-author:activestory:external_version_entry';
      const externalStory = 'native-author:story:external_version_story';
      const entryFixture = { availableInits:[], triggerCondition:{ type:'AND', conditions:[] }, activation:{ kind:'active' } };
      const coverage = JSON.stringify({
        resourceDefinitions: [{ resourceId:'native-author:resource:version_token', label:'已采用的版本徽章', wallet:'Global' }],
        passivePools: [{ id:'native-author:passivepool:version_pool', name:'已采用的版本池', children:[] }],
        stories: [{ id:historicalStory, name:'已采用的历史剧情', startContext:originalStory.startContext,
          nodes:[{ id:'history-line', type:'talklet', content:{ kind:'narration', text:'精确历史节点正文' } }] }],
        activeStories: [{ ...entryFixture, id:historicalEntry, storyId:historicalStory, availableInits:['base:init:schale_office'], openingTitle:'原始同文件关联入口' },
          { ...entryFixture, id:externalEntry, storyId:externalStory, openingTitle:'原始异文件关联入口' }],
      });
      const next = host.author.workingCopies.writeFrom(view, [
        { path, text, create:true }, { path:'content/version-coverage.json', text:coverage, create:true },
        { path:'story/external-version.json', text:JSON.stringify({stories:[{
          ...originalStory, id:externalStory, name:'同 Mod 当前另外文件',
          nodes:[{ id:'external-line', type:'talklet', content:{ kind:'narration', text:'另一个文件的专属正文' } }],
        }]}), create:true },
      ]);
      await host.author.workingCopies.flush(next);
      return { id, path, historicalStory, historicalEntry, externalEntry, externalStory,
        head: host.author.workingCopies.savedStamp(id).head, running: host.author.getAppliedWorkingRevision(id) };
    })()`);
    assert.equal(seeded.head, 1);
    assert.equal(seeded.running, 0);
    const r0 = await read();
    const name = () => evaluate("__ui.game.registry.items.get('native-author:item:material')?.name ?? null");
    assert.equal(await name(), null);

    await enter();
    await clickVisible(back);
    await clickVisible('[data-modal-action="return-current-workspace"]');
    await leave();
    const kept = await read();
    assert.equal(kept.adoptionId, r0.adoptionId);
    assert.equal(kept.save, r0.save);
    assert.equal(await name(), null);

    const review = async () => {
      await clickVisible(back);
      await clickVisible('[data-modal-action="review-and-return-workspace"]');
    };
    await enter();
    await review();
    await clickVisible('[data-pack-application-options] > summary');
    await clickVisible('[data-modal-action="preflight-datapack"]');
    await wait(() => evaluate("document.querySelector('[data-pack-preflight-status]')?.textContent.includes('检查通过')"),
      'the fixed saved version did not preflight').catch(async error => {
      console.error('Preflight:', await evaluate("document.querySelector('[data-pack-preflight-status]')?.textContent"));
      throw error;
    });
    const inspected = await read();
    assert.equal(inspected.adoptionId, r0.adoptionId);
    assert.equal(inspected.save, r0.save);
    await clickVisible('[data-modal-action="apply-datapack"]');
    await leave();
    const r1 = await read();
    assert.equal(r1.save, r0.save + 1);
    assert.notEqual(r1.adoptionId, r0.adoptionId);
    assert.equal(await name(), '原生作者 r1');

    const previous = await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});
    await ready(previous);
    const cold = await read();
    assert.equal(cold.adoptionId, r1.adoptionId);
    assert.equal(cold.save, r1.save);
    assert.equal(cold.active, 'base:init:schale_office');
    assert.equal(await name(), '原生作者 r1');

    const savedHead = () => evaluate(`__ui.host.author.workingCopies.savedStamp(` + JSON.stringify(seeded.id) + `)?.head`);
    const edit = async (text, revision) => {
      await enter();
      await clickVisible('[data-editor-work-type="pack-management"]');
      await clickVisible('[data-pack-select="' + seeded.id + '"]');
      await wait(() => evaluate('Boolean(__ui.host.author.workingCopies.get(' + JSON.stringify(seeded.id) + '))'), 'author view is not ready');
      await evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
      if (revision === 2) {
        const details = '.editor-pack-inspector [data-pack-integrity]';
        const digest = await evaluate('__ui.host.packs.getPackCatalog().entries.find(row => row.id === ' + JSON.stringify(seeded.id) + ')?.contentDigest');
        assert.ok(digest, 'The actual library record has no digest');
        const displays = text => evaluate('document.body.innerText.includes(' + JSON.stringify(text) + ')');
        assert.equal(await displays(digest), false);
        assert.equal(await displays(cold.adoptionId), false);
        await clickVisible(details + ' > summary');
        assert.equal(await displays(digest), true);
        await clickVisible(details + ' > summary');
        assert.equal(await displays(digest), false);
      }
      await clickVisible('[data-pack-open-editing="' + seeded.id + '"]');
      const selector = '[data-working-file]';
      await wait(() => evaluate(`[...(document.querySelector(` + JSON.stringify(selector) + `)?.options ?? [])].some(option => option.value === `
        + JSON.stringify(seeded.path) + ')'), 'author file did not appear in the actual file dialog', 7000).catch(async error => {
          console.error('AUTHOR FILES', await evaluate("document.querySelector('.app-modal.is-open')?.innerText"));
          console.error('AUTHOR PAGE', (await evaluate('document.body.innerText')).slice(-3800));
          console.error('SEEDED', seeded, 'WATCHED', watched.filter(x=>x.exceptionDetails));
          throw error;
        });
      // Select the fixture path; typing and saving are browser interactions.
      await evaluate(`(() => { const select = document.querySelector('[data-working-file]');
        select.value = ` + JSON.stringify(seeded.path) + `; select.dispatchEvent(new Event('change', {bubbles:true})); })()`);
      await clickVisible('[data-working-text]');
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
      await send('Input.insertText',{text});
      assert.equal(await evaluate("document.querySelector('[data-working-text]').value"), text);
      if (revision === 2) {
        const rv = '[data-working-file-version-controls] ';
        await clickVisible(rv + '[data-author-version="baseline"]');
        await wait(() => evaluate("document.querySelector('[data-working-version-notice] [data-author-version-status]')?.textContent.includes('没有可读取的同路径原版')"), 'new file has no baseline');
        assert.equal(await evaluate("Boolean(document.querySelector('[data-working-file-version-controls] [data-author-version=trial]'))"),
          false, 'raw file tools must not suggest declaration-level runnable history');
        await clickVisible(rv + '[data-author-version="current"]');
        assert.equal(await evaluate("document.querySelector('[data-working-text]').value"), text);
        assert.ok([1, 2].includes(await savedHead()), 'version preview must not create a new author revision');
        assert.equal((await read()).save, r1.save);
      }
      await clickVisible('[data-modal-action="save"]');
      await wait(async () => (await savedHead()) === revision, 'the real file Save did not produce author r' + revision);
      await clickVisible('.app-modal.is-open button.modal-close');
    };

    await edit('{', 2);
    assert.equal(await name(), '原生作者 r1');
    await review();
    await clickVisible('[data-modal-action="apply-datapack"]');
    const invalid = await wait(() => evaluate("document.querySelector('[data-workbench-apply-failure]')?.textContent"), 'bad candidate did not report its blocked stage');
    assert.match(invalid, /内容检查|JSON 解析失败/);
    assert.match(await evaluate("document.querySelector('[data-workbench-apply-detail]')?.textContent ?? document.querySelector('[data-workbench-apply-failure]')?.textContent"), /items\/material\.json/);
    const rejected = await read();
    assert.equal(rejected.adoptionId, r1.adoptionId);
    assert.equal(rejected.save, r1.save);
    assert.equal(await savedHead(), 2);
    await clickVisible('[data-modal-action="use-previous"]');
    await leave();

    const item = { id: 'native-author:item:material', name: '原生作者 r3', description: '', maxStack: 99, rarity: 'common', type: 'material' };
    await edit(JSON.stringify({items:[item]}), 3);
    await review();
    await clickVisible('[data-modal-action="apply-datapack"]');
    await leave();
    const healed = await read();
    assert.equal(healed.save, r1.save + 1);
    assert.equal(await name(), '原生作者 r3');
    const repairedHead = await savedHead();
    // Seed one real author Entry and two same-named Stories, but select only through the product UI.
    const navi = await evaluate(`(async () => {
      const copies = __ui.host.author.workingCopies;
      const record = ${JSON.stringify(seeded.id)};
      const copy = await __ui.host.author.openAuthoringWorkingView(record);
      const story = [...__ui.game.registry.stories.values()][0];
      const entry = [...__ui.game.registry.activeStories.values()][0];
      const a = 'native-author:story:navi_a', b = 'native-author:story:navi_b', id = 'native-author:activestory:navi';
      const files = JSON.stringify({ stories: [
        { ...story, id:a, name:'同名真实剧情', publicDescription:'甲来自作者文件的公开梗概' },
        { ...story, id:b, name:'同名真实剧情', publicDescription:'乙来自作者文件的公开梗概' + ' 这是一段需要右栏自己滚动的说明。'.repeat(70) },
      ], activeStories: [{ ...entry, id, storyId:a }] });
      const next = copies.writeFrom(copy, [{ path:'story/native-linked-navi.json', text:files, create:true }]);
      await copies.flush(next);
      return { id, a, b, fixed:story.id, fixedName:story.name, saved:copies.savedStamp(record).head };
    })()`);
    await clickVisible('#story-editor-launch');
    await wait(() => evaluate(`!!__ui.authoringProjectIndex()?.resolve({ recordId:${JSON.stringify(seeded.id)}, table:'stories',
      key:${JSON.stringify(navi.b)} }).row`), 'the exact author index has not settled');
    await wait(() => evaluate(`__ui.editor.openAuthorDeclaration(${JSON.stringify(seeded.id)}, 'activeStories', ${JSON.stringify(navi.id)},
      'story/native-linked-navi.json')`), 'the actual author Entry fixture did not open');
    const docTools = '.story-editor-document-controls';
    const more = docTools + ' .story-editor-document-tools';
    const versionControls = Array(5).fill('author-file-version');
    const normalRibbon = ['preview', ...versionControls, ...coreControls];
    assert.deepEqual(await ribbonControls(), normalRibbon, 'Entry Ribbon should only have switches/versions');
    await clickVisible(more + ' > summary');
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('${more} button[data-authoring-action]')].map(el => el.dataset.authoringAction)`),
      ['check', 'pack', 'apply']);
    assert.equal(await evaluate(`document.querySelectorAll('${docTools} [data-editor-action="save"]').length`), 1);
    await clickVisible(more + ' > summary');
    const entryField = '[data-working-entry-field="storyId"]';
    const controls = '[data-reference-control]:has(' + entryField + ')';
    const chooseStory = controls + ' [data-reference-navi]';
    const quickInput = controls + ' [data-linked-story-query]';
    const attachment = '[data-linked-story-attachment]';
    const card = attachment + ' .story-identity-card';
    const shownStory = () => evaluate(`document.querySelector(${JSON.stringify(card)})?.dataset.editorStoryTarget`);
    const quick = '[data-author-navi-dropdown]';
    const dialog = 'dialog[data-linked-story-navi][open]';
    const sideMemory = () => evaluate(`JSON.stringify((() => {
      const side=__ui.editor.workbench.explorer.snapshot('story');
      return [side.queries,side.expandedOverrides,side.searchExpandedOverrides,document.querySelector('[data-editor-workspace]').dataset.editorWorkspaceView];
    })())`);
    const leftBefore = await sideMemory();
    const escapePicker = async () => {
      await send('Input.dispatchKeyEvent', { type:'rawKeyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
      await send('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
    };
    const typeLookup = async (selector, text) => {
      await clickVisible(selector);
      await send('Input.dispatchKeyEvent', { type:'rawKeyDown', modifiers:2, key:'a', code:'KeyA', windowsVirtualKeyCode:65 });
      await send('Input.dispatchKeyEvent', { type:'keyUp', modifiers:2, key:'a', code:'KeyA', windowsVirtualKeyCode:65 });
      await send('Input.insertText', { text });
    };
    const fieldValue = () => evaluate(`document.querySelector(${JSON.stringify(entryField)}).value`);
    await send('Emulation.setDeviceMetricsOverride', { width:1100, height:800, deviceScaleFactor:1, mobile:false });
    const quickValue = () => evaluate(`document.querySelector(${JSON.stringify(quickInput)}).value`);
    const initialStoryTitle = await quickValue();
    await wait(async () => (await shownStory()) === navi.a
      && (await evaluate(`document.querySelector(${JSON.stringify(attachment)})?.dataset.linkedStoryState`)) === 'ready',
      'the committed Story attachment was not mounted');
    assert.equal(await evaluate(`(() => {
      const badge=document.querySelector(${JSON.stringify(card)});
      const css=getComputedStyle(badge);
      return !badge.disabled && !badge.closest('[data-reference-control]') && !document.querySelector(${JSON.stringify(controls + ' [data-editor-story-target]')})
        && css.borderBottomRightRadius === '12px' && css.borderTopLeftRadius === '6px' && css.backgroundImage.includes('linear-gradient');
    })()`), true);
    await typeLookup(quickInput, '同名 剧情');
    assert.equal(await shownStory(), navi.a);
    assert.equal(await evaluate(`document.querySelectorAll(${JSON.stringify(quick + ' [role="option"]')}).length`), 2);
    await escapePicker();
    await wait(() => evaluate(`!document.querySelector(${JSON.stringify(quick)})`), 'quick lookup did not close on Escape');
    assert.equal(await quickValue(), initialStoryTitle);
    assert.equal(await shownStory(), navi.a);
    await typeLookup(quickInput, '从未存在的剧情 ID');
    assert.equal(await evaluate(`document.querySelectorAll(${JSON.stringify(quick + ' [role="option"]')}).length`), 0);
    await clickVisible('[data-story-working-field="openingTitle"]');
    assert.equal(await quickValue(), initialStoryTitle);
    assert.equal(await savedHead(), navi.saved);
    assert.equal(await fieldValue(), navi.a);
    await typeLookup(quickInput, '真实   navi_b');
    assert.equal(await evaluate(`document.querySelectorAll(${JSON.stringify(quick + ' [role="option"]')}).length`), 1);
    await clickVisible(quick + ' [role="option"][title*="' + navi.b + '"]');
    await wait(async () => (await savedHead()) === navi.saved + 1 && (await fieldValue()) === navi.b,
      'quick lookup did not save exactly one working revision');
    await wait(async () => (await shownStory()) === navi.b, 'the attachment did not project the newly committed selection');

    const modalSizes = [];
    for (const [width,height] of [[1100,800],[680,800],[390,560]]) {
      await send('Emulation.setDeviceMetricsOverride', { width:width === 390 ? 680 : width, height, deviceScaleFactor:1, mobile:false });
      if (width === 680) {
        await typeLookup(quickInput, '同名 navi_b');
        await clickVisible(chooseStory);
        assert.equal(await evaluate(`document.querySelector(${JSON.stringify(dialog + ' input[type="search"]')}).value`), '同名 navi_b');
      } else {
        await clickVisible(chooseStory);
      }
      if (width === 390) await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor:1, mobile:false });
      const dims = await evaluate(`(() => {
        const modal=document.querySelector(${JSON.stringify(dialog)});
        const box=modal.getBoundingClientRect(), footer=modal.querySelector('footer').getBoundingClientRect();
        const tree=modal.querySelector('.linked-story-navi__browse').getBoundingClientRect();
        const detail=modal.querySelector('.linked-story-navi__detail').getBoundingClientRect();
        return { width:box.width,height:box.height,tree:tree.width,detail:detail.width,
          fits:box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight
            && footer.bottom <= box.bottom && modal.scrollWidth <= modal.clientWidth+1
            && tree.right <= detail.left + 1 && tree.top === detail.top
            && modal.querySelectorAll('.editor-directory-scroll').length === 1 && !modal.querySelector('[data-editor-workspace]') };
      })()`);
      assert.equal(dims.fits, true, JSON.stringify(dims));
      assert.ok(dims.detail > 135 && dims.tree > 180, JSON.stringify(dims));
      modalSizes.push(dims);
      const search = dialog + ' input[type="search"]';
      if (width !== 680) await typeLookup(search, '同名真实剧情');
      await clickVisible(dialog + ' [data-editor-explorer-action="open"][title*="' + navi.b + '"]');
      assert.match(await evaluate(`document.querySelector(${JSON.stringify(dialog + ' .linked-story-navi__detail [data-navi-summary]')}).textContent`),
        /乙来自作者文件的公开梗概/);
      assert.equal(await evaluate(`(() => {
        const right=document.querySelector(${JSON.stringify(dialog + ' .linked-story-navi__detail')});
        const confirm=document.querySelector(${JSON.stringify(dialog + ' [data-navi-confirm]')}).getBoundingClientRect();
        return right.scrollHeight > right.clientHeight && right.scrollWidth <= right.clientWidth+1
          && confirm.bottom <= innerHeight;
      })()`), true);
      assert.equal(await savedHead(), navi.saved + 1);
      assert.equal(await fieldValue(), navi.b);
      if (width !== 390) await escapePicker();
      else {
        await typeLookup(search, navi.fixed);
        await clickVisible(dialog + ' [data-editor-explorer-action="open"][title*="' + navi.fixed + '"]');
        await clickVisible(dialog + ' [data-navi-confirm]');
      }
      await wait(() => evaluate(`!document.querySelector(${JSON.stringify(dialog)})`), 'linked Story chooser did not close');
      assert.equal(await sideMemory(), leftBefore);
    }
    await send('Emulation.clearDeviceMetricsOverride');
    await wait(async () => (await savedHead()) === navi.saved + 2, 'full chooser did not save exactly one further working revision');
    await wait(() => evaluate(`document.querySelector(${JSON.stringify(entryField)})?.value === ${JSON.stringify(navi.fixed)}
      && document.querySelector(${JSON.stringify(quickInput)})?.value === ${JSON.stringify(navi.fixedName)}`),
      'the dependent Story did not appear in the saved reference field');
    await wait(async () => (await shownStory()) === navi.fixed, 'the attachment did not show the confirmed Base dependency');
    await clickVisible(card);
    await wait(() => evaluate(`__ui.editor.storyEditor.state.target?.id === ${JSON.stringify(navi.fixed)}
      && __ui.editor.storyEditor.state.sourceSelection === 'pack:' + __ui.host.packs.getRunningPackId('base')`),
      'the Story attachment did not open the exact Base source');
    assert.equal(await savedHead(), navi.saved + 2);
    assert.equal((await read()).adoptionId, healed.adoptionId);

    const maintenanceEntry = 'native-author:activestory:native_move_entry';
    const missingStory = 'native-author:story:missing_for_review';
    const fromPath = 'story/maintenance-proof.json', toPath = 'story/maintenance-target.json';
    // Seed only the fixture. All review, preview and acceptance actions use product controls.
    const beforeReview = await evaluate(`(async () => {
      const id = ${JSON.stringify(seeded.id)};
      const copies = __ui.host.author.workingCopies;
      const copy = copies.get(id);
      const example = [...__ui.game.registry.activeStories.values()][0];
      const text = JSON.stringify({ activeStories: [{ ...example, id:${JSON.stringify(maintenanceEntry)}, storyId:${JSON.stringify(missingStory)} }] });
      const next = copies.writeFrom(copy, [{ path:${JSON.stringify(fromPath)}, text, create:true }]);
      await copies.flush(next);
      return copies.savedStamp(id).head;
    })()`);
    const reviewRoot = '[data-author-maintenance-review]';
    await clickVisible('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
    await clickVisible('[data-pack-select="' + seeded.id + '"]');
    // The async revision summary moves both adjacent buttons when it expands.
    const details = '[data-pack-work-state="' + seeded.id + '"] [data-pack-work-details]';
    await wait(() => evaluate(`document.querySelector(${JSON.stringify(details)})?.hidden === false`),
      'Selected pack revision details did not load before maintenance');
    await clickVisible('[data-pack-diagnostic-review="' + seeded.id + '"]');
    await wait(() => evaluate(`Boolean(document.querySelector(${JSON.stringify(reviewRoot + '[data-diagnostic-ready]')}))`),
      'the author maintenance rail did not mount the selected pack report');
    assert.equal(await evaluate(`(() => {
      const workspace = document.querySelector('[data-editor-workspace]');
      const root = document.querySelector(${JSON.stringify(reviewRoot)});
      return workspace.dataset.editorWorkspaceView === 'browse'
        && document.querySelector('[data-author-maintenance-pack]').value === ${JSON.stringify(seeded.id)}
        && root.textContent.includes('影响：') && root.textContent.includes('下一步：')
        && root.textContent.includes(${JSON.stringify(missingStory)})
        && !root.querySelector('[data-diagnostic-new-id]') && !root.closest('[role=dialog]');
    })()`), true);
    await clickVisible(reviewRoot + ' [data-diagnostic-mode="move"]');
    await typeLookup(reviewRoot + ' [data-diagnostic-move-query]', 'native_move_entry');
    await clickVisible(reviewRoot + ' [data-diagnostic-move-row="0"]');
    await typeLookup(reviewRoot + ' [data-diagnostic-move-path]', toPath);
    await clickVisible(reviewRoot + ' [data-diagnostic-action="preview-move"]');
    assert.equal(await savedHead(), beforeReview);
    assert.match(await evaluate(`document.querySelector(${JSON.stringify(reviewRoot + ' [data-diagnostic-plan]')}).textContent`), /maintenance-proof.json.*maintenance-target.json/);
    await clickVisible(reviewRoot + ' [data-diagnostic-action="clear-plan"]');
    assert.equal(await savedHead(), beforeReview);
    await clickVisible(reviewRoot + ' [data-diagnostic-action="preview-move"]');
    await clickVisible(reviewRoot + ' [data-diagnostic-action="accept-plan"]');
    await wait(async () => (await savedHead()) === beforeReview + 1, 'moving the declaration did not save one author revision');
    const readAuthor = path => evaluate(`(async () => await __ui.host.author.workingCopies.authorSnapshot(${JSON.stringify(seeded.id)})
      .files.find(file => file.path === ${JSON.stringify(path)}).bytes.text())()`).then(JSON.parse);
    assert.deepEqual((await readAuthor(fromPath)).activeStories, []);
    assert.equal((await readAuthor(toPath)).activeStories[0].id, maintenanceEntry);
    await clickVisible(reviewRoot + ' [data-diagnostic-mode="issues"]');
    await clickVisible(reviewRoot + ' [data-diagnostic-repair]');
    const fixPicker = 'dialog[data-author-navi-dialog][open]';
    await typeLookup(fixPicker + ' input[type="search"]', navi.a);
    await clickVisible(fixPicker + ' .story-editor-list-item');
    assert.equal(await savedHead(), beforeReview + 1);
    await clickVisible(reviewRoot + ' [data-diagnostic-action="accept-plan"]');
    await wait(async () => (await savedHead()) === beforeReview + 2, 'repairing the approved reference did not save one author revision');
    assert.equal((await readAuthor(toPath)).activeStories[0].storyId, navi.a);
    assert.equal((await read()).adoptionId, healed.adoptionId);
    const maintenance = { before:beforeReview, moved:beforeReview+1, repaired:await savedHead(), applied:false };

    const versions = '.workspace-column--center';
    const version = mode => ribbon + ' [data-author-version="' + mode + '"]';
    const inspect = (selector, prop) => evaluate('document.querySelector(' + JSON.stringify(selector) + ')?.' + prop);
    const grip = '[data-editor-workspace-ribbon-grip]';
    const key = async (key, windowsVirtualKeyCode) => {
      for (const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent',{type, key, windowsVirtualKeyCode});
    };
    const setDensity = async (density) => {
      await clickVisible(grip);
      await (density === 'compact' ? key('ArrowUp',38) : key('ArrowDown',40));
      await wait(() => evaluate(`document.querySelector('[data-editor-workspace-header]').dataset.editorWorkspaceRibbon === '${density}'`),
        'Ribbon density grip did not switch to ' + density);
    };
    const versionHead = await savedHead();
    await wait(() => evaluate(`__ui.editor.openAuthorDeclaration(${JSON.stringify(seeded.id)},'items','native-author:item:material',${JSON.stringify(seeded.path)})`),
      'the actual authored Item did not open');
    assert.deepEqual(await ribbonControls(), [...versionControls, ...coreControls]);
    await wait(async () => await inspect(version('baseline'), "hasAttribute('data-author-version-unavailable')") && !await inspect(version('trial'), 'disabled'),
      'a newly authored Item has no predecessor, but successful organization did record its current value');
    await clickVisible('[data-editor-workspace-rail] [data-editor-work-type="author-maintenance"]');
    await wait(() => evaluate(`Boolean(document.querySelector(${JSON.stringify(reviewRoot)}))`),
      'The standalone maintenance left rail no longer enters the tool');
    assert.deepEqual(await ribbonControls(), coreControls);
    await wait(() => evaluate(`__ui.editor.openAuthorDeclaration(${JSON.stringify(seeded.id)},'stories',${JSON.stringify(navi.a)},'story/native-linked-navi.json')`),
      'the actual authored Story did not open');
    assert.deepEqual(await ribbonControls(), normalRibbon, 'Story Ribbon should only have switches/versions');
    const mode = ribbon + ' [data-editor-workspace-action="mode"]';
    await clickVisible(mode);
    await wait(() => evaluate("document.querySelector('[data-editor-workspace]').dataset.editorWorkspaceMode === 'classic'"),
      'the unchanged Classic mode switch did not work');
    await clickVisible('[data-editor-workspace-header] [data-editor-workspace-action="mode"]');
    assert.deepEqual(await ribbonControls(), normalRibbon);

    const narrowRibbon = [];
    for (const width of [1100, 680, 390]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height:760, deviceScaleFactor:1, mobile:false });
      for (const density of ['compact','expanded']) {
        const gripHit = await evaluate(`(() => {
          const node=document.querySelector('[data-editor-workspace-ribbon-grip]');
          const r=node.getBoundingClientRect();
          const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return { left:r.left, top:r.top, gripWidth:r.width, height:r.height, viewport:innerWidth, hit:hit?.className,
            visible: hit===node };
        })()`);
        assert.ok(gripHit.visible, JSON.stringify({ width, density, ...gripHit }));
        await setDensity(density);
        const fit = await evaluate(`(() => {
          const ribbon = document.querySelector('[data-editor-ribbon-scroll]');
          const rect = ribbon.getBoundingClientRect();
          const controls = [...ribbon.querySelectorAll('.editor-workspace__tool:not([hidden])')];
          const sameRow = group => {
            const band = group.map(el => { const r=el.getBoundingClientRect(); return (r.top+r.bottom)/2; });
            return band.length < 2 || Math.max(...band)-Math.min(...band) <= 3;
          };
          const selectors = controls.filter(el => ['current','baseline','trial'].includes(el.dataset.authorVersion));
          const sources = selectors.map(el => el.getBoundingClientRect());
          const use = controls.find(el => el.dataset.authorVersion === 'use');
          const action = use.getBoundingClientRect();
          const workspace = controls.filter(el => !el.hasAttribute('data-author-version'));
          const corners = [use, ...selectors].map(el => {
            const css = getComputedStyle(el);
            return [css.borderTopLeftRadius,css.borderTopRightRadius,css.borderBottomLeftRadius,css.borderBottomRightRadius];
          });
          return { width:${width}, density:${JSON.stringify(density)}, height:rect.height, clientHeight:ribbon.clientHeight, inside:rect.right <= innerWidth + 1, scroll:ribbon.scrollWidth-ribbon.clientWidth,
            column:sources.length === 3 && sources.every((r,i) => r.left === sources[0].left && r.right === sources[0].right
              && r.height >= 20 && (!i || r.top > sources[i-1].bottom)),
            large:action.left > sources[0].right && action.top === sources[0].top && action.bottom === sources.at(-1).bottom
              && action.width >= 116 && action.height >= 64,
            actionWidth:action.width, actionHeight:action.height,
            commandGroup:selectors[0].closest('[role="group"]').getAttribute('aria-label') === '声明版本',
            separator:getComputedStyle(use.closest('[role="group"]')).borderInlineEndWidth === '1px',
            iconScale:use.querySelector('svg').getBoundingClientRect().width > selectors[0].querySelector('svg').getBoundingClientRect().width,
            neutral:getComputedStyle(use).backgroundColor === 'rgba(0, 0, 0, 0)',
            rounded:corners.every(row => row[0] !== '0px' && new Set(row).size === 1),
            sameWorkspaceRow:sameRow(workspace), sameVersionRow:sameRow(selectors.concat(use)), reachable:controls.filter(el => !el.disabled).every(el => {
              el.scrollIntoView({block:'nearest',inline:'nearest'});
              const r=el.getBoundingClientRect(), hit=document.elementFromPoint((r.left+r.right)/2, (r.top+r.bottom)/2);
              return hit === el || el.contains(hit);
            }) };
        })()`);
        assert.ok(fit.inside && fit.commandGroup && fit.separator && fit.neutral && fit.rounded && fit.sameWorkspaceRow && fit.reachable, JSON.stringify(fit));
        if (density === 'expanded') {
          assert.ok(fit.column && fit.large && fit.iconScale && fit.height >= 100, JSON.stringify(fit));
        } else {
          assert.ok(fit.sameVersionRow && fit.height <= 36, JSON.stringify(fit));
        }
        narrowRibbon.push(fit);
      }
    }
    await send('Emulation.clearDeviceMetricsOverride');
    const viewSelect = ribbon + ' [data-editor-workspace-view-select]';
    await clickVisible(viewSelect);
    await key('End',35); await key('Enter',13);
    await wait(async () => (await layout()) === 'focus', 'Ribbon view selector did not switch to center-only view');
    await clickVisible(viewSelect);
    await key('Home',36); await key('Enter',13);
    await wait(async () => (await layout()) === 'three', 'Ribbon view selector did not return the left and right panes');

    const newStory = '.story-editor-left [data-editor-action="new"]';
    await clickVisible(newStory);
    await wait(() => evaluate("Boolean(document.querySelector('.app-modal.is-open [data-story-new-mod]'))"),
      'New Story was not available from the left directory');
    await clickVisible('.app-modal.is-open .modal-close');
    await clickVisible(docTools + ' [data-editor-action="save"]');
    await wait(() => evaluate("document.querySelector('[data-story-author-save-status]')?.textContent.includes('已保存')"),
      'The relocated Story Save control did not reach the working-file save');
    assert.equal(await savedHead(), versionHead);
    await clickVisible(more + ' > summary');
    const previewSelection = more + ' [data-authoring-preview-entry]';
    await clickVisible(previewSelection);
    await key('Home',36); await key('Enter',13);
    assert.equal(await evaluate(`document.querySelector('${previewSelection}').value`), '');
    await clickVisible(previewSelection);
    await key('End',35); await key('Enter',13);
    const chosenEntry = await evaluate(`document.querySelector('${previewSelection}').value`);
    assert.ok(chosenEntry, 'The relocated Story trial-entry selector failed to choose an actual entry');
    assert.equal(await evaluate(`document.querySelector('${more}').open`), true);
    await clickVisible(ribbon + ' [data-authoring-action="preview"]');
    await wait(() => evaluate(`__ui.editor.storyEditor.state.preview?.decisions.entryId === ${JSON.stringify(chosenEntry)}`),
      'The Story Ribbon did not start preview from the locally selected entry');
    assert.deepEqual(await ribbonControls(), ['close-preview', 'theme', 'mode']);
    await evaluate('window.previewBeforeRestart = __ui.editor.storyEditor.state.preview');
    await clickVisible('.editor-workspace__ribbon [data-authoring-action="restart-preview"], .story-preview-route-actions [data-authoring-action="restart-preview"]');
    await wait(() => evaluate(`__ui.editor.storyEditor.state.preview !== window.previewBeforeRestart
      && __ui.editor.storyEditor.state.preview?.decisions.entryId === ${JSON.stringify(chosenEntry)}`),
      'Restarting inside the preview pane did not open a new session for the chosen entry');
    await evaluate('delete window.previewBeforeRestart');
    await clickVisible(ribbon + ' [data-authoring-action="close-preview"]');
    await wait(() => evaluate('!__ui.editor.storyEditor.state.preview'), 'The simplified Ribbon did not leave Story playback');
    assert.deepEqual(await ribbonControls(), normalRibbon);
    assert.equal(await savedHead(), versionHead);
    assert.equal((await read()).adoptionId, healed.adoptionId);

    // Declaration-version coverage lives in the dedicated --content-versions-proof scenario:
    // moves/same ID, independent tab modes, pre-live trial, single declaration restoration and cold adoption.
    const uncaughtExceptions = watched.filter(row => row.exceptionDetails).length;
    assert.equal(uncaughtExceptions, 0);
    assert.equal(dialogs, 0);
    console.log(JSON.stringify({ entry: '/game', authorDev, published, saved: seeded.head,
      plainReturn: {before: initial.save, after: plain.save},
      returnCurrent: {before: r0.save, after: kept.save, runningAuthorRevision: seeded.running},
      preflightWrites: inspected.save - r0.save, adoptionRevision: r1.save, coldRevision: cold.save,
      invalidFileHead: 2, rejectedAdoptionUnchanged: rejected.save === r1.save, repairedHead, linkedStoryNavi: { modalSizes, quick:navi.b, full:navi.fixed, saved:navi.saved + 2 }, maintenance, ribbon: { narrowRibbon, chosenEntry, oldPackShortcut: false },
      repairedAdoption: healed.save, registryItem: await name(), uncaughtExceptions,
      chrome: await (await fetch("http://127.0.0.1:" + debugging + "/json/version")).json().then(details => details.Browser) },null,2));
  } else if (areaDemo) {
    const travel = async (from, node) => {
      await clickVisible('[data-area-map-open="area-map-demo:area:' + from + '"]');
      await clickVisible('[data-area-map-node="' + node + '"] .area-map-node__point');
      await clickVisible('[data-area-map-action="travel"][data-area-map-travel-node="' + node + '"]');
    };
    const texts = ['你穿过街道，抵达了中央广场。', '接下来，去哪里看看呢？'];
    const outputs = () => evaluate(`[...document.querySelectorAll('.chat-narration-text')].map(node => node.textContent)`);
    await travel('a', 'plaza');
    const readArrival = () => evaluate(`JSON.stringify({
      area: __ui.game.state.currentAreaId,
      story: __ui.game.story.getPlaybackView(null),
      layout: [...document.querySelectorAll('[data-workspace-frame]')].map(e => e.getAttribute('data-workspace-frame')),
      text: document.body.innerText.slice(0, 4300)
    })`);
    const sendSelector = '[data-send][data-story-token]';
    const waitLine = async line => {
      try { return await wait(async () => { const actual = await outputs(); return actual.includes(line) && actual; },
        'first arrival did not render authored narration: ' + line, 18000); }
      catch (error) {
        console.error('AreaMap review sample:', await readArrival().catch(failure => String(failure)));
        console.error('AreaMap exceptions:', JSON.stringify(watched.filter(x => x.exceptionDetails)));
        throw error;
      }
    };
    await waitLine(texts[0]);
    await clickVisible(sendSelector); // The actual story intentionally waits for the player's continuation.
    const narrated = await waitLine(texts[1]);
    assert.ok(narrated.indexOf(texts[0]) < narrated.indexOf(texts[1]));
    const chat = await evaluate('document.body.innerText');
    assert.ok(chat.indexOf('移动到了 中央广场') >= 0 && chat.indexOf('移动到了 中央广场') < chat.indexOf(texts[0]));
    const gate = await wait(() => evaluate(`(() => {
      if (document.querySelector('[data-area-map-open="area-map-demo:area:b"]:not(:disabled)')) return 'map';
      if (document.querySelector(${JSON.stringify(sendSelector)} + ':not(:disabled)')) return 'story';
      return null;
    })()`), 'story controls did not release the final line');
    if (gate === 'story') await clickVisible(sendSelector);
    await travel('b', 'current');
    await travel('a', 'plaza');
    await wait(() => evaluate(`!!document.querySelector('[data-area-map-open="area-map-demo:area:b"]')`), 'return to plaza was not observed');
    const repeated = await outputs();
    assert.deepEqual(texts.map(line => repeated.filter(s => s === line).length), [1, 1]);
    const databases = await evaluate('(async () => (await indexedDB.databases()).map(db => db.name))()');
    assert.equal(databases.some(name => name === 'arona-clicker-engine' || name === 'arona-clicker'), false);
    const uncaughtExceptions = watched.filter(x => x.exceptionDetails).length;
    assert.equal(uncaughtExceptions, 0);
    console.log(JSON.stringify({ entry: url, first: texts, clickedRevisit: true, replayedFirstVisit: false, formalDatabase: false, uncaughtExceptions }, null, 2));
  } else if (characters) {
    // Only the setup grants use the explicit isolated development console.
    // Training, navigating and switching variants all use real pointer hit tests.
    await clickVisible('.gameplay-b-test-console-toggle');
    await clickVisible('[data-training-office]');
    await wait(() => evaluate("__ui.game.state.activeInit === 'base:init:schale_office'"), 'training office did not start');
    await evaluate('__ui.commands.stop()');
    if (!await evaluate("!!document.querySelector('.gameplay-b-test-console[open]')")) {
      await clickVisible('.gameplay-b-test-console-toggle');
    }
    for (const variant of ["base:variant:hoshino","base:variant:hoshino_swimsuit","base:variant:hoshino"]) {
      await evaluate(`document.querySelector('#gameplay-b-test-console-command').value = ${JSON.stringify('getValue base:chara:' + variant)}`);
      await clickVisible('[data-test-console-run]');
    }
    assert.equal(await evaluate(`__ui.game.statsService.evaluate('$GlobalCharacterAcquisitions hoshino')`),3);
    await clickVisible('[data-test-console-close]');
    await clickVisible('[data-workspace-navigation="contacts"]');
    await clickVisible("[data-select-variant=\"base:variant:hoshino\"]");
    const detailLevel = () => evaluate("document.querySelector('.char-panel [data-character-peak-level]')?.textContent");
    assert.equal(await detailLevel(),'Lv.1');
    await clickVisible("[data-add-exp=\"base:variant:hoshino\"]");
    const trained = await wait(async () => {
      const result = await detailLevel();
      return result !== 'Lv.1' && result;
    }, 'actual training button did not refresh the mounted history');
    await clickVisible('[data-service="settings"]');
    await clickVisible('[data-service="records"]');
    await clickVisible('#collection-modal');
    await clickVisible('[data-collection-tab="characters"]');
    await clickVisible('[data-collection-character="hoshino"]');
    await clickVisible("[data-collection-variant=\"base:variant:hoshino\"]");
    const levelValues = () => evaluate(`['current-level','peak-level'].map(kind => document.querySelector('.app-modal.is-open [data-character-'+kind+']')?.textContent)`);
    assert.deepEqual(await levelValues(),[trained,trained]);
    await clickVisible("[data-collection-variant=\"base:variant:hoshino_swimsuit\"]");
    assert.deepEqual(await levelValues(),['Lv.1','Lv.1']);
    await clickVisible('[data-collection-back]');
    await clickVisible('[data-collection-character="hoshino"]');
    assert.equal(await evaluate(`document.querySelector('.app-modal.is-open [data-collection-variant][aria-pressed=true]')?.dataset.collectionVariant`),"base:variant:hoshino_swimsuit");
    const uncaughtExceptions = watched.filter(x=>x.exceptionDetails).length;
    assert.equal(uncaughtExceptions,0);
    console.log(JSON.stringify({entry:url, grants:3, variants:2, trained, switchedTo:"base:variant:hoshino_swimsuit",
      switchedLevel:'Lv.1', rememberedAfterBack:true, uncaughtExceptions },null,2));
  } else if(fieldTripProof){
    const {runFieldTripProof}=await import('./browser/field-trip-proof.mjs');
    await runFieldTripProof({send,evaluate,wait,clickVisible,watched,ready,readSave:read}).catch(async error=>{console.error('FIELD TRIP PAGE:',await evaluate('document.body.innerText.slice(-7000)').catch(String));throw error;});
  } else if (playground) {
    assert.equal(await evaluate('Boolean(__ui.workbenchContentRuntime)'), false);
    const databaseNames = () => evaluate('(async () => (await indexedDB.databases()).map(row => row.name))()');
    const hasFormalDb = names => names.includes('arona-clicker-engine') || names.includes('arona-clicker');
    const before = await databaseNames();
    assert.equal(hasFormalDb(before), false);
    assert.equal(await evaluate(`(() => {
      document.querySelector('.gameplay-b-test-console-toggle').click();
      document.querySelector('[data-training-office]').click();
      __ui.commands.stop();
      return __ui.game.state.activeInit;
    })()`), 'base:init:schale_office');
    assert.equal(await evaluate('Boolean(__ui.host.adoption)'), false);
    if (await evaluate("Boolean(document.querySelector('.gameplay-b-test-console[open]'))")) await clickVisible('[data-test-console-close]');
    await clickVisible('#world-editor-launch');
    await wait(() => evaluate("!!document.querySelector('[data-editor-workspace]')"), 'temporary workbench did not open');
    if (!await evaluate("Boolean(document.querySelector('[data-editor-workspace-action=back]'))")) {
      await clickVisible('[data-editor-workspace-action="mode"]');
    }
    await clickVisible('[data-editor-workspace-action="back"]');
    await wait(() => evaluate("!document.querySelector('[data-editor-workspace]')"), 'temporary workbench could not return');
    if (!await evaluate("Boolean(document.querySelector('.gameplay-b-test-console[open]'))")) await clickVisible('.gameplay-b-test-console-toggle');
    const credit = "__ui.game.state.resources['base:resource:credit'] ?? 0";
    const balance = await evaluate(credit);
    const runGrant = command => evaluate(`(() => {
      document.querySelector('#gameplay-b-test-console-command').value = ${JSON.stringify(command)};
      document.querySelector('[data-test-console-run]').click();
      return document.querySelector('[data-test-console-result]').textContent;
    })()`);
    // The bundled addition-test development pack owns the winning ResourceDefinition for Base credit.
    assert.match(await runGrant('getValue base:resource:credit 17'), /找不到资源定义/);
    assert.equal(await evaluate(credit), balance);
    assert.match(await runGrant('getValue addition-test:resource:credit 17'), /本次投送/);
    assert.equal(await evaluate(credit), balance + 17);
    assert.equal(hasFormalDb(await databaseNames()), false);
    const previous = await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});
    await ready(previous);
    assert.equal(await evaluate('__ui.game.state.activeInit'),'');
    assert.equal(await evaluate(credit), 0);
    assert.equal(hasFormalDb(await databaseNames()), false);
    console.log(JSON.stringify({entry:url, applied:17, restoredLobby:true, formalDatabase:false,
      uncaughtExceptions:watched.filter(x=>x.exceptionDetails).length}, null, 2));
  } else {
    const first = await read();
    assert.equal(first.version, '5.0.0'); assert.equal(first.mode, 'lobby'); assert.equal(first.active, '');
    assert.deepEqual(first.roots.sort(), legacy ? ['arona-clicker','arona-clicker-engine'] : ['arona-clicker-engine']);
    assert.equal(first.foundLegacy,legacy);
    assert.equal(first.asset,'data:image/png;base64,'); assert.ok(first.hasSave);
    const office = 'base:init:schale_office';
    await clickVisible('[data-init-select="' + office + '"]');
    await clickVisible('[data-init-purchase="' + office + '"]');
    await wait(() => evaluate('__ui.game.state.unlockedInits.includes(' + JSON.stringify(office) + ')'),
      'native lobby click did not unlock the free Schale Office');
    await clickVisible('[data-init="' + office + '"]:not([data-init-confirm])');
    assert.equal(await evaluate('__ui.game.state.activeInit'), '', 'overview must not start a round');
    await clickVisible('[data-init="' + office + '"][data-init-confirm]');
    await wait(() => evaluate('__ui.game.state.activeInit === ' + JSON.stringify(office)), 'native lobby confirmation did not enter the office');
    if (officeDev) {
      const published = await evaluate(`[...__ui.host.packs.getRunningPackSources()].map(o=>[o.modName,o.version])`);
      assert.deepEqual(published, [['base','1.0.3'],['gameplay-b','1.0.0'],['addition-test','0.1.0'],['area-achievement-demo','1.0.0']]);
    }
    await evaluate(`(() => {
      __ui.commands.stop(); __ui.commands.tick(); __ui.commands.tick();
      document.querySelector('[data-service="settings"]').click();
    })()`);
    await wait(() => evaluate(`!!document.querySelector('[data-service="saves"]')`), 'actual settings saves link not rendered');
    await evaluate(`document.querySelector('[data-service="saves"]').click()`);
    await wait(() => evaluate("!!document.querySelector('#save-game')"), 'actual save button not rendered');
    await evaluate("document.querySelector('#save-game').click()");
    const saved = await wait(async()=> { const row = await read(); return row.save > first.save && row; }, 'manual save did not commit');
    assert.equal(saved.mode,'paused'); assert.equal(saved.persistedFrames,2); assert.equal(saved.active,'base:init:schale_office');
    await evaluate("document.querySelector('#load-game').click()");
    await wait(() => evaluate("document.body.innerText.includes('存档已加载')"), 'actual load action did not report success');
    assert.equal((await read()).liveFrames,2);
    const previous = await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});
    await ready(previous);
    const cold = await read();
    assert.equal(cold.adoptionId, first.adoptionId); assert.equal(cold.save,saved.save);
    assert.equal(cold.active,saved.active); assert.equal(cold.liveFrames,saved.liveFrames); assert.equal(cold.running,false);
    assert.equal(cold.asset,first.asset);
    if (legacy) {
      assert.equal(dialogs,2);
      const markers = await evaluate(`(async()=>{
        const old = await new Promise((yes,no)=> { const r = indexedDB.open('arona-clicker',2);r.onerror=()=>no(r.error);r.onsuccess=()=>yes(r.result); });
        try { const row = await new Promise((yes,no)=>{const r=old.transaction('pack-snapshots').objectStore('pack-snapshots').get('current');r.onerror=()=>no(r.error);r.onsuccess=()=>yes(r.result);});
          return [localStorage.getItem('acprogram_save'),row,old.version]; } finally { old.close(); }
      })()`);
      assert.deepEqual(markers,['legacy-raw-marker','legacy-blob-marker',2]);
    }
    const oldRun = await evaluate('__ui.game.state.worldProgressId');
    await clickVisible('[data-topbar-action="world-lines"]');
    assert.equal(await evaluate('__ui.game.state.worldProgressId'),oldRun);
    await clickVisible('[data-retire-init]');
    await clickVisible('.modal-close');
    assert.equal(await evaluate('__ui.game.state.worldProgressId'),oldRun);
    const resource = 'base:resource:credit';
    const originalBalance = await evaluate(`__ui.game.state.resources[${JSON.stringify(resource)}] ?? 0`);
    await evaluate(`window.__offlineFixtureClock = Date.now() + 100; Date.now = () => window.__offlineFixtureClock;`);
    await clickVisible('[data-park-current-init]');
    await wait(() => evaluate('__ui.game.state.activeInit === ""'), 'parking failed to return to lobby');
    assert.equal(await evaluate('__ui.game.state.initSnapshots["base:init:schale_office"].worldProgressId'), oldRun);
    await evaluate('window.__offlineFixtureClock += 3300');
    await clickVisible('[data-init-confirm]');
    await wait(() => evaluate(`__ui.game.state.activeInit === 'base:init:schale_office'
      && [...document.querySelectorAll('.toast-message')].some(row=>row.textContent.includes('离线结算') && row.textContent.includes('+36'))`),
      'confirmed offline credit was absent from actual player feedback');
    await evaluate('__ui.commands.stop()');
    assert.equal(await evaluate(`__ui.game.state.resources[${JSON.stringify(resource)}]`), originalBalance + 36);
    const credited = await read();
    assert.equal(credited.save, saved.save + 1);
    assert.equal(credited.persistedFrames, saved.persistedFrames);
    await clickVisible('[data-topbar-action="world-lines"]');
    assert.match(await evaluate("document.querySelector('[data-offline-report]').textContent"), /实际 \+36/);
    await clickVisible('[data-park-current-init]');
    assert.equal(await evaluate("[...document.querySelectorAll('.toast-message')].some(row=>row.textContent.includes('离线结算'))"), false);
    await clickVisible('[data-retire-init]');
    await clickVisible('[data-modal-action="retire-run"]');
    await wait(() => evaluate('!__ui.game.state.initSnapshots?.["base:init:schale_office"]'), 'formal retirement did not commit');
    assert.equal(await evaluate('Boolean(__ui.game.state.initSnapshots?.["base:init:schale_office"])'),false);
    await clickVisible('[data-init-confirm]');
    await wait(() => evaluate('__ui.game.state.activeInit === "base:init:schale_office"'), 'new run did not start after confirmed retirement');
    assert.notEqual(await evaluate('__ui.game.state.worldProgressId'),oldRun);
    assert.equal(watched.filter(row=>row.exceptionDetails).length,0,'browser reported an uncaught exception');
    console.log(JSON.stringify({entry:'/game',legacy,officeDev,enteredOfficeThroughUi:true,dialogs,chrome:await (await fetch('http://127.0.0.1:' + debugging + '/json/version')).json().then(x=>x.Browser),
      first,saved,cold, offlineCredit:36, afterOfflineSave:credited.save, parkedAndRetired:true, uncaughtExceptions:watched.filter(x=>x.exceptionDetails).length },null,2));
  }
} finally {
  if (ws?.readyState === WebSocket.OPEN) {
    // Close the actual browser, including an Edge child relaunched by its Windows compatibility launcher.
    try {
      const closed = new Promise(resolve => ws.addEventListener('close', resolve, {once:true}));
      ws.send(JSON.stringify({ id:2147483647, method:'Browser.close' }));
      await Promise.race([closed, sleep(1000)]);
    } catch { /* The fallback only owns the spawned test browser. */ }
  }
  ws?.close(); chrome.kill(); preview.kill();
  // Only the freshly created, disposable profile is removed; screenshots and receipts stay.
  await rm(profile,{recursive:true,force:true,maxRetries:12,retryDelay:200}).catch(error=>console.warn('Test profile cleanup:',error.message));
}
