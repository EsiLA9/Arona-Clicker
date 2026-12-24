import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {enterOffice} from './editor-theme-proof.mjs';

/** Only available in the dedicated Vite fixture. All game actions are real
 * player clicks; the test hook registers transient URLs in actual PicService. */
export async function runGameVisualResourceProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_RESOURCE_STAGE; if(stage)assert.match(stage,/^[a-z0-9-]+$/);
  const evidence=[],prefix='.test-artifacts/game-visual-resource'+(stage?'-'+stage:'');
  const viewport={width:1418,height:902,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const main='base:area:schale_main',library='base:area:schale_library';
  const printer='base:spot:credit_printer',terminal='base:spot:comms_terminal';
  const primary='base:background(pic):hoshino',fallback='base:overlay(pic):triangles';
  const printerPic='base:icon(pic):visual_fixture_printer',terminalPic='base:icon(pic):visual_fixture_terminal';
  const byPart=part=>'[data-next-image-part='+JSON.stringify(part)+']';
  const register=(id,url)=>evaluate('__visualPicFixture('+JSON.stringify(id)+','+JSON.stringify(url)+')');
  const url=(key,delay=0)=>'/__visual-runtime-fixture__/'+key+'.svg'+(delay?'?delay='+delay:'');
  const available=s=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e||e.matches(":disabled,[aria-disabled=true]"))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;})()');
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const read=()=>evaluate(`(()=>{
    const root=document.querySelector('[data-next-page-root]'), hud=document.querySelector('[data-next-game-hud]');
    const dimensions=e=>e?.getBoundingClientRect().toJSON();
    const parts=Object.fromEntries(Array.from(document.querySelectorAll('[data-next-image-part]'),slot=>{
      const img=slot.querySelector('img[data-next-managed-image]');
      // The new layer painter uses decoded-image receipt markers + actual CSS
      // background-image. There is no presented IMG naturalWidth to invent.
      const layers=Array.from(slot.querySelectorAll('[data-next-managed-layer][data-next-layer-pic][data-next-layer-url]'),node=>({
        key:node.dataset.nextManagedLayer,pic:node.dataset.nextLayerPic,src:node.dataset.nextLayerUrl,
        painted:getComputedStyle(node).backgroundImage!=='none',opacity:getComputedStyle(node).opacity
      }));
      if(img)layers.push({src:img.getAttribute('src'),painted:img.naturalWidth>0,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,opacity:img.style.opacity});
      return [slot.dataset.nextImagePart,{entity:slot.dataset.nextImageEntity,ready:slot.hasAttribute('data-next-image-ready'),
        src:layers[0]?.src??null,layers,rect:dimensions(slot),placeholder:!!slot.querySelector('[data-next-image-placeholder]')}];
    }));
    const facilities=Object.fromEntries(Array.from(document.querySelectorAll('.next-area-facility'),row=>{
      const id=row.querySelector('[data-next-spot-focus]')?.dataset.nextSpotFocus;
      return [id,{primary:getComputedStyle(row).getPropertyValue('--game-primary').trim(),inline:row.style.getPropertyValue('--game-primary'),
        paper:getComputedStyle(row).backgroundColor,rect:dimensions(row)}];
    }));
    return {route:__ui.workspaceLocation().route,area:__ui.game.state.currentAreaId,frames:__ui.game.state.totalFrames,
      credit:__ui.game.getView().resources['base:resource:credit']??0,parts,facilities,rootColor:root?getComputedStyle(root).getPropertyValue('--game-primary').trim():null,
      hudColor:hud?getComputedStyle(hud).color:null,renderer:document.querySelector('#app')?.dataset.gamePageRenderer};
  })()`);
  async function screenshot(name){
    const state=await read(),file=prefix+'-'+name+'.png';
    const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'));evidence.push({name,file,...state});return state;
  }
  const readyPart=(part,src)=>wait(async()=>{const p=(await read()).parts[part];return p?.ready&&p.layers.some(l=>l.painted&&(!src||l.src===src))&&p;},'image '+part+' not ready: '+src,5000);
  const emptyPart=part=>wait(async()=>{const p=(await read()).parts[part];return p&&!p.ready&&p.src===null&&p.placeholder&&p;},'image '+part+' not at fallback',5000);
  const mark=()=>evaluate(`window.__resourceProofMark={root:document.querySelector('[data-next-page-root]'),hud:document.querySelector('[data-next-game-hud]'),
    cover:document.querySelector('[data-next-image-part=area-cover]'),panorama:document.querySelector('[data-next-image-part=area-panorama]'),
    printer:document.querySelector('[data-next-area-right] [data-next-spot-focus="base:spot:credit_printer"]'),terminal:document.querySelector('[data-next-area-right] [data-next-spot-focus="base:spot:comms_terminal"]')}`);
  const retained=()=>evaluate(`Object.fromEntries(Object.entries(window.__resourceProofMark).map(([k,n])=>[k,n?document.contains(n):null]))`);
  await enterOffice(api);
  assert.equal(await evaluate('typeof __visualPicFixture'),'function','fixture not installed');
  await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  for(let i=0;i<100;i++){
    if(await available('[data-area-workspace-open]')&&!await evaluate('__ui.game.story.isBlockingMovement()'))break;
    for(const candidate of ['[data-story-choice]:not([disabled])','[data-story-card-token]:not([aria-disabled=true])','[data-send]:not([disabled])']){
      if(!await available(candidate))continue;
      if(candidate.includes('data-send')&&await evaluate('document.querySelector("[data-send]")?.classList.contains("idle")').catch(()=>false))break;
      await clickVisible(candidate);break;
    }
    await sleep(250);
  }
  await clickVisible('[data-area-workspace-open]');
  await readyPart('area-cover');await readyPart('area-panorama');
  await readyPart('spot:'+printer);await readyPart('spot:'+terminal);
  const initial=await screenshot('01-authored-and-fixture');
  assert.notEqual(initial.facilities[printer].primary,initial.facilities[terminal].primary,'explicit authored local spot colors not distinct');
  assert.notEqual(initial.facilities[printer].primary,initial.rootColor,'spot leaked to page or inherited root instead of authored color');
  assert.notEqual(initial.facilities[terminal].primary,initial.rootColor,'terminal lacks local color');
  await mark();

  // Real Pic source disappears. Both area slots use the declared geometry.
  await register(primary,'');await register(fallback,'');
  await emptyPart('area-cover');await emptyPart('area-panorama');
  const absent=await screenshot('02-unavailable');
  assert.deepEqual(absent.parts['area-cover'].rect,initial.parts['area-cover'].rect,'fallback changed cover geometry');
  assert.deepEqual(absent.parts['area-panorama'].rect,initial.parts['area-panorama'].rect,'fallback changed panorama geometry');
  assert.ok(Object.values(await retained()).every(x=>x!==false),'resource removal remounted gameplay nodes');

  // Same Pic, two actual slots. Count server requests, not synthetic load calls.
  const a=url('shared-red',220);
  await register(primary,a);
  const pending=await read();
  assert.equal(pending.parts['area-cover'].src,null,'pending image displayed before readiness');
  assert.equal(pending.parts['area-panorama'].src,null,'pending panorama displayed before readiness');
  await screenshot('03-pending');
  await readyPart('area-cover',a);await readyPart('area-panorama',a);
  const shared=await screenshot('04-shared-ready');
  const counts=await evaluate('fetch("/__visual-runtime-fixture__/stats").then(r=>r.json())');
  assert.equal(counts['shared-red.svg'],1,'one shared address generated duplicate actual network fetches');
  evidence.push({name:'shared-image-loads',counts,retained:await retained()});
  assert.ok(Object.values(await retained()).every(x=>x!==false),'image readiness remounted gameplay nodes');

  // Unrelated reference and local facility update must not alter siblings or page paint.
  await register('base:overlay(pic):ba_triangles_svg',url('unrelated-blue'));
  await settle();
  const unrelated=await read();
  assert.deepEqual(unrelated.parts,shared.parts,'unrelated Pic event altered visible parts');
  await register(printerPic,url('printer-changed-blue'));
  await readyPart('spot:'+printer,url('printer-changed-blue'));
  const changed=await screenshot('05-local-spot-image');
  assert.deepEqual(changed.parts['spot:'+terminal],shared.parts['spot:'+terminal],'printer event changed terminal image');
  assert.equal(changed.facilities[terminal].primary,shared.facilities[terminal].primary);
  assert.equal(changed.rootColor,shared.rootColor);
  assert.equal(changed.hudColor,shared.hudColor);

  // Actual failed request, then recovery by real PicService notification.
  await register(primary,url('bad-main'));
  await emptyPart('area-cover');await emptyPart('area-panorama');
  await screenshot('06-load-error-fallback');
  await register(primary,url('recovered-green'));
  await readyPart('area-cover',url('recovered-green'));await readyPart('area-panorama',url('recovered-green'));
  await screenshot('07-recovered');

  // A slow image exceeds readiness deadline, while ticks remain live.
  const slow=url('timeout-blue',2400),before=await read(),start=Date.now();
  await register(primary,slow);
  await emptyPart('area-cover');await emptyPart('area-panorama');
  const timed=await screenshot('08-timeout-fallback');
  evidence.push({name:'bounded-timeout',elapsedMs:Date.now()-start,beforeFrames:before.frames,afterFrames:timed.frames});
  assert.ok(Date.now()-start<2300,'image wait did not respect readiness bound');
  await wait(async()=> (await read()).frames>before.frames,'game tick paused during image readiness',4000);

  // Rapid A→B→A and real location change: late response cannot repopulate old owner.
  const latest=url('latest-red'),late=url('late-green',800);
  await register(primary,latest);await readyPart('area-cover',latest);
  await register(primary,late);await register(primary,latest);
  await readyPart('area-cover',latest);await sleep(950);
  await readyPart('area-panorama',latest);
  await screenshot('09-latest-wins');
  await register(primary,url('exit-green',800));
  await clickVisible('[data-area='+JSON.stringify(library)+']');
  await wait(async()=> (await read()).area===library,'actual library travel');
  await sleep(1000);
  const afterExit=await screenshot('10-library-no-stale');
  assert.ok(Object.values(afterExit.parts).every(p=>p.layers.every(l=>!l.src?.includes('exit-green'))),'late previous area image leaked into library');
  await clickVisible('[data-area='+JSON.stringify(main)+']');
  await wait(async()=> (await read()).area===main,'actual return to main');
  await register(primary,url('back-main-red'));
  await readyPart('area-cover',url('back-main-red'));
  await screenshot('11-return-current');

  // Actual theme preview on the current area: local authored colors remain
  // distinct and preview geometry remains intact. No fake theme command.
  const baseColor=await read();
  await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-recipe-open]');await clickVisible('.theme-lab [data-live-preview]');await clickVisible('.theme-lab [data-palette]');
  const key=async(key,code)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});};
  await key('Home',36);await key('ArrowDown',40);await key('ArrowDown',40);await key('Enter',13);
  await wait(async()=> (await read()).rootColor!==baseColor.rootColor,'actual color preview');
  const preview=await screenshot('12-local-color-preview');
  assert.notEqual(preview.facilities[printer].primary,preview.facilities[terminal].primary,'local spot colors collapsed in preview');
  assert.deepEqual(preview.facilities[printer].rect,baseColor.facilities[printer].rect,'preview changed facility geometry');
  await clickVisible('.theme-lab [data-close]');
  await wait(async()=> (await read()).rootColor===baseColor.rootColor,'preview did not restore actual root color');
  await screenshot('13-preview-restored');
  await evaluate('delete globalThis.__visualPicFixture');
  assert.equal(api.watched.filter(row=>row.exceptionDetails).length,0,'uncaught exception');
  await writeFile(prefix+'.json',JSON.stringify({entry:'/game',fixture:'test-only Vite config: authored spot themes and Pic declarations, actual PicService registrations, local HTTP valid/error/delayed image responses',viewport,evidence},null,2));
}
