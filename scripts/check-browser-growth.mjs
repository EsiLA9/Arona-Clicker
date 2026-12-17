/** Native pointer test for the actual no-character Spot loop, not a detached HTML mock.
 * Run from the repository root; provide Chrome/Chromium using ARONA_TEST_CHROME.
 */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
const browser = process.env.ARONA_TEST_CHROME;
const port = Number(process.env.ARONA_TEST_PORT ?? 33731);
const fixture = '/tests/engineering-modularization/fixtures/spot-growth-browser.html';
if (!browser) throw new Error('Set ARONA_TEST_CHROME to Chrome or Chromium.');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid ARONA_TEST_PORT.');
const origin = 'http://127.0.0.1:' + port;
await mkdir('.test-artifacts', { recursive: true });
const profile = await mkdtemp(resolve('.test-artifacts/growth-chrome-'));
const vite = spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
const chrome = spawn(browser,['--headless', ...(process.env.ARONA_TEST_NO_SANDBOX === '1' ? ['--no-sandbox'] : []), '--disable-gpu', '--window-size=1440,1000',
  '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--user-data-dir='+profile, 'about:blank'],{stdio:'ignore'});
let ws, launchError;
for (const process of [vite, chrome]) {
  process.on('error', error => { launchError = error; });
  process.on('exit', status => { launchError = Error('Isolated native test process exited: ' + status); });
}
const watched = [];
async function wait(fn) {
  let failed;
  for (let i=0;i<400;i++) {
    if (launchError) throw launchError;
    try { const result = await fn(); if (result) return result; } catch(error) { failed = error; }
    await pause(80);
  }
  throw Error('not reached', {cause:failed});
}
try {
  const debug = (await wait(()=>readFile(resolve(profile,'DevToolsActivePort'),'utf8'))).split('\n')[0];
  await wait(async()=> (await fetch(origin+fixture)).ok);
  const tab = (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(row=>row.type==='page');
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done,fail)=>{ws.addEventListener('open',done,{once:true});ws.addEventListener('error',fail,{once:true});});
  const pending = new Map();
  let counter=0;
  ws.addEventListener('message', ({data})=>{
    const packet=JSON.parse(data);
    if(packet.id){const cb=pending.get(packet.id);pending.delete(packet.id);
      if(packet.error) cb?.reject(Error(JSON.stringify(packet.error)));else cb?.resolve(packet.result);
    } else if(packet.method==='Runtime.exceptionThrown') watched.push(packet.params);
  });
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++counter;
    pending.set(id,{resolve,reject});
    ws.send(JSON.stringify({id,method,params}));
    setTimeout(()=>{if(pending.delete(id)) reject(Error(method));},6000).unref();
  });
  const evaluate=async expression=>{
    const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const locate = async selector => wait(()=>evaluate('(()=>{const b=document.querySelector('+JSON.stringify(selector)+');if(!b)return null; b.scrollIntoView({block:"center"}); const r=b.getBoundingClientRect();return r.width&&r.height ? {x:r.x+r.width/2,y:r.y+r.height/2}:null;})()'));
  const point=(type,{x,y},mouse)=>call('Input.dispatchMouseEvent',{type,x,y,...(mouse?{button:'left',clickCount:1}: {})});
  const click=async selector=>{
    const p=await locate(selector);
    await point('mouseMoved',p);
    await point('mousePressed',p,true);
    await point('mouseReleased',p,true);
    await pause(40);
  };
  await call('Page.enable'); await call('Runtime.enable');
  await call('Page.navigate',{url:origin+fixture});
  await wait(()=>evaluate('!!window.probe'));
  const read=()=>evaluate('(()=>({level:probe.game.state.spotLevels[probe.FACILITY]??0,water:probe.game.state.resources[probe.WATER]??0,area:probe.game.state.currentAreaId,chip:document.querySelector("[data-resource-has-amount]")?.hidden??null}))()');
  const purchase='[data-upgrade="growth:spot:filter"]';
  const collect='[data-collect-spot="growth:spot:collector"]';
  await click(purchase);
  assert.equal((await read()).level,0);
  assert.equal((await read()).chip,true);
  for(let i=0;i<3;i++) await click(collect);
  assert.equal((await read()).water,6);
  assert.equal((await read()).chip,false);
  await click(purchase);
  assert.equal((await read()).level,1);
  assert.equal((await read()).water,0);
  await point('mouseMoved',await locate('[data-tooltip="spot:growth:spot:filter"] .mini-card-title'));
  await wait(()=>evaluate('document.querySelector(".floating-tooltip.is-open")?.textContent.includes("约 2 秒")'));
  await evaluate('probe.command.tick()');
  await wait(()=>evaluate('document.querySelector(".floating-tooltip.is-open")?.textContent.includes("约 1 秒")'));
  await evaluate('probe.command.tick()');
  await wait(()=>evaluate('document.querySelector(".floating-tooltip.is-open")?.textContent.includes("现在可支付")'));
  await click(purchase);
  assert.equal((await read()).level,2);
  assert.equal((await read()).water,0);
  await click('[data-area="growth:area:next"]');
  assert.equal((await read()).area,'growth:area:next');
  await evaluate('probe.command.tick()');
  assert.equal((await read()).water,8);
  const result={browser:await call('Browser.getVersion'),final:await read(),uncaught:watched};
  assert.deepEqual(watched,[]);
  await writeFile('.test-artifacts/growth-native-result.json',JSON.stringify(result,null,2));
  console.log('NATIVE GROWTH PASS', JSON.stringify(result));
} finally {ws?.close(); chrome.kill(); vite.kill();}
