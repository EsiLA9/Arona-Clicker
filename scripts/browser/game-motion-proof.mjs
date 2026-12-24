import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

// Real player route, separate Chrome profile. No engine or save injection.
export async function runGameMotionProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_VISUAL_MOTION??'before';
  assert.match(stage,/^[a-z0-9-]+$/);
  const base='.test-artifacts/game-motion-'+stage,evidence=[];
  const browser=await send('Browser.getVersion'),viewport={width:1418,height:902,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const available=s=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e||e.matches(":disabled,[aria-disabled=true]"))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden";})()');
  const state=()=>evaluate(`(()=>{
    const app=document.querySelector('#app'),root=document.querySelector('[data-next-page-root]'),hover=document.querySelector('.floating-tooltip.is-open');
    const rect=e=>e?.getBoundingClientRect().toJSON();
    return {renderer:app?.dataset.gamePageRenderer,preference:app?.dataset.gamePagePreference,route:__ui.workspaceLocation().route,
      tab:__ui.panelState.rightTab,area:__ui.game.state.currentAreaId,focus:__ui.panelState.nextAreaSpotId??null,
      primary:root?.style.getPropertyValue('--game-primary'),rootIdentity:window.__motionRoot===root,
      columns:Array.from(root?.querySelectorAll('.next-area-column')??[],rect),
      pictureParts:[...document.querySelectorAll('[data-next-image-part]')].map(e=>({part:e.dataset.nextImagePart,entity:e.dataset.nextImageEntity,ready:e.hasAttribute('data-next-image-ready'),layers:e.querySelectorAll('[data-next-managed-layer]').length})),
      hover: hover?.innerText??null,hudTips:[...document.querySelectorAll('[data-next-hud-tip]:not([hidden])')].map(n=>n.textContent),
      animations:document.getAnimations().filter(a=>a.playState==='running').map(a=>({target:a.effect?.target?.className?.toString(),name:a.animationName,duration:a.effect?.getTiming().duration}))};
  })()`);
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const expect=async (kind,renderer='next',area)=>wait(async()=>{const s=await state();return s.route.kind===kind&&s.renderer===renderer&&(!area||s.area===area)&&s;},'expected '+kind+'/'+renderer+'/'+area,10000);
  async function capture(name){
    await settle();const row=await state(),file=base+'-'+name+'.png',image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});evidence.push({name,file,...row});
    console.log('MOTION',name,JSON.stringify({route:row.route.kind,renderer:row.renderer,area:row.area,focus:row.focus,tab:row.tab,hover:row.hover?.slice(0,150),tips:row.hudTips,animations:row.animations,rootIdentity:row.rootIdentity}));
    return row;
  }
  async function hover(selector){
    const pt=await evaluate('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    if(!pt)return false;await send('Input.dispatchMouseEvent',{type:'mouseMoved',...pt});await new Promise(r=>setTimeout(r,500));return true;
  }
  const main='base:area:schale_main',library='base:area:schale_library',printer='base:spot:credit_printer';
  await enterOffice(api);
  await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  await expect('game','next',main);
  for(let i=0;i<100;i++){
    if(await available('[data-area-workspace-open]')&&!await evaluate('__ui.game.story.isBlockingMovement()'))break;
    for(const selector of ['[data-story-choice]:not([disabled])','[data-story-card-token]:not([aria-disabled=true])','[data-send]:not([disabled])']){
      if(!await available(selector))continue;
      if(selector.includes('data-send')&&await evaluate('document.querySelector("[data-send]")?.classList.contains("idle")'))break;
      await clickVisible(selector);break;
    }
    await new Promise(r=>setTimeout(r,250));
  }
  await evaluate('window.__motionRoot=document.querySelector("[data-next-page-root]")');
  if(stage!=='before'){
    const wave='[data-next-motion-paint="new"]';
    const overlay='[data-next-motion-overlay]';
    const motion=()=>evaluate(`(()=>{
      const root=document.querySelector('[data-next-page-root]'),o=document.querySelector('[data-next-motion-overlay]'),g=o?.querySelector('[data-next-motion-paint="new"]');
      const a=g?.getAnimations()[0],r=root.getBoundingClientRect(),p=x=>Array.from(x?.querySelectorAll('.next-motion-art-layer')??[],e=>e.style.backgroundImage);
      return {active:root.dataset.nextMotionActive??null,clip:g?getComputedStyle(g).clipPath:null,animationTime:a?.currentTime??null,duration:a?.effect?.getTiming().duration??null,
        timing:a?.effect?.getKeyframes().map(k=>k.clipPath),rect:r.toJSON(),overlayCount:document.querySelectorAll('[data-next-motion-overlay]').length,
        inert:o?.inert??null,pointer:o?getComputedStyle(o).pointerEvents:null,interactive:o?.querySelectorAll('button,input,select,a,[data-area],[data-upgrade]').length??0,
        oldArt:p(o?.querySelector('[data-next-motion-paint="old"]')),newArt:p(g),rootSame:window.__motionRoot===root,
        retained:window.__motionNodes?.map((n,i)=>n===document.querySelector(['[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]'][i]))};
    })()`);
    await evaluate(`window.__motionNodes=['[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]'].map(s=>document.querySelector(s));window.__motionClicks=[];document.addEventListener('click',e=>{if(e.isTrusted)window.__motionClicks.push({x:e.clientX,y:e.clientY,area:e.target.closest('[data-area]')?.dataset.area??null});},true)`);
    const fixture=process.env.ARONA_VISUAL_MOTION_FIXTURE==='1';
    const readyArt=()=>evaluate('document.querySelector("[data-next-image-part=area-cover]")?.hasAttribute("data-next-image-ready")');
    if(fixture)await wait(readyArt,'authored outgoing art');
    const finish=async()=>{await wait(async()=>{const m=await motion();return !m.active&&!m.overlayCount},'motion did not clear',3000);assert.equal(await evaluate('document.querySelectorAll("[data-next-motion-source]").length'),0);};
    const clickTravel=async id=>{await clickVisible('[data-area="'+id+'"]');};
    const frame=async name=>{const m=await motion(),image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}),last=await motion(),file=base+'-'+name+'.png';
      await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});evidence.push({name,file,before:m,after:last,state:await state()});console.log('WAVE',name,JSON.stringify({active:m.active,clip:m.clip,after:last.clip,oldArt:m.oldArt.length,newArt:m.newArt.length,time:m.animationTime,retained:m.retained}));return {m,last,data:image.data};};
    await evaluate(`window.__motionTrace=[];new MutationObserver(ms=>{for(const m of ms)window.__motionTrace.push({t:performance.now(),old:m.oldValue,now:m.target.getAttribute('data-next-motion-active')})}).observe(window.__motionRoot,{attributes:true,attributeFilter:['data-next-motion-active'],attributeOldValue:true})`);
    if(fixture)await evaluate(`(async()=>{const {NextPlayMotion}=await import('/src/ui/workspace/next-play-motion.ts');window.__motionCalls=[];for(const method of ['capture','playWave','playLocal','cancel','reconcile']){const original=NextPlayMotion.prototype[method];if(typeof original!=='function')continue;NextPlayMotion.prototype[method]=function(...args){const entry={method,t:performance.now(),arg:method==='capture'?args[0]:method==='playWave'?!!args[0]:undefined,hidden:document.hidden,active:document.querySelector('[data-next-page-root]')?.dataset.nextMotionActive};window.__motionCalls.push(entry);const result=original.apply(this,args);entry.result=method==='capture'?!!result:undefined;entry.after=document.querySelector('[data-next-page-root]')?.dataset.nextMotionActive;return result}}})()`);
    const oldFrame=await frame('01-outgoing');
    await clickTravel(library);
    await wait(async()=> (await motion()).active==='wave','real travel wave',2000).catch(async error=>{console.log('WAVE TRACE',JSON.stringify({state:await state(),motion:await motion(),trace:await evaluate('window.__motionTrace'),calls:await evaluate('window.__motionCalls'),clicks:await evaluate('window.__motionClicks') }));throw error});
    const first=await frame('02-wave-early');
    assert.equal(first.m.overlayCount,1);assert.equal(first.m.inert,true);assert.equal(first.m.pointer,'none');assert.equal(first.m.interactive,0);
    assert.ok(first.m.rootSame&&first.m.retained.every(Boolean));
    const click=await evaluate('window.__motionClicks.at(-1)');
    const geometry=(m)=>m.clip?.match(/circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)/)?.slice(1).map(Number);
    const firstCircle=geometry(first.m);assert.ok(firstCircle,'missing computed single circle '+first.m.clip);
    assert.ok(Math.abs(firstCircle[1]+first.m.rect.x-click.x)<=1&&Math.abs(firstCircle[2]+first.m.rect.y-click.y)<=1,'circle origin differs from actual trusted click');
    // Pause only the already-running native animation for a deterministic
    // screenshot. This does not gate gameplay or the independent rapid-input check.
    await evaluate(`(()=>{const a=document.querySelector('[data-next-motion-paint="new"]')?.getAnimations()[0];if(!a)return false;window.__proofWaveAnimation=a;a.pause();a.currentTime=125;return true})()`);
    if(fixture)await wait(async()=>{const m=await motion();return m.newArt.some(u=>u.includes('url('))&&await readyArt()},'actual incoming authored art did not reach current wave',1500);
    assert.ok(await evaluate('document.querySelector(\'[data-next-motion-paint="new"]\')?.getAnimations()[0]===window.__proofWaveAnimation'),'actual wave identity changed during picture readiness');
    const middle=await frame('03-wave-middle');
    const midCircle=geometry(middle.m);assert.ok(midCircle&&midCircle[0]>0,'missing intermediate circle');
    assert.equal(midCircle[1],firstCircle[1]);assert.equal(midCircle[2],firstCircle[2]);
    await evaluate('document.querySelector(\'[data-next-motion-paint="new"]\')?.getAnimations()[0]?.play()');
    await finish();await expect('game','next',library);if(fixture)await wait(readyArt,'authored incoming art');
    const result=await frame('04-incoming');
    if(fixture){
      assert.ok(first.m.oldArt.length&&middle.m.newArt.length,'wave does not contain actual old/new prepared art');
      // Compare the real Chrome PNGs at stable points away from the circle
      // boundary. Ignore changing text by demanding agreement with a settled frame.
      const comparison=await evaluate(`(async()=>{async function decode(s){const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);return{w:c.width,h:c.height,data:g.getImageData(0,0,c.width,c.height).data}}
        const [a,b,c]=await Promise.all([${JSON.stringify(oldFrame.data)},${JSON.stringify(middle.data)},${JSON.stringify(result.data)}].map(decode));
        const [radius,cx,cy]=${JSON.stringify(midCircle)},root=${JSON.stringify(middle.m.rect)};
        const pixel=(i,x,y)=>Array.from(i.data.slice((y*i.w+x)*4,(y*i.w+x)*4+3)),diff=(x,y)=>x.reduce((n,v,i)=>n+Math.abs(v-y[i]),0);
        const matched={inside:[],outside:[]},counts={inside:0,outside:0},cover={inside:0,outside:0};
        const area=document.querySelector('[data-next-image-part=area-cover]').getBoundingClientRect();
        for(let y=20;y<a.h-20;y+=10)for(let x=20;x<a.w-20;x+=10){
          const d=Math.hypot(x-root.x-cx,y-root.y-cy);if(Math.abs(d-radius)<35)continue;
          const old=pixel(a,x,y),mid=pixel(b,x,y),next=pixel(c,x,y);if(diff(old,next)<45)continue;
          const side=d<radius?'inside':'outside';
          if(diff(mid,side==='inside'?next:old)<=15){counts[side]++;if(matched[side].length<8)matched[side].push({x,y,old,mid,next,d});if(x>area.left+6&&x<area.right-6&&y>area.top+6&&y<area.bottom-6)cover[side]++}
        }return {counts,cover,matched}})()`);
      evidence.push({name:'paint-pixel-comparison',comparison});console.log('WAVE PIXELS',JSON.stringify(comparison));
      assert.ok(comparison.counts.inside>10&&comparison.counts.outside>10,'wave pixels did not preserve old/new paint on opposite sides');
      assert.ok(comparison.cover.inside+comparison.cover.outside>0,'wave did not include authored area illustration');
    }
    // An independently running, unpaused wave is interrupted by real native
    // pointer clicks. No synthetic dispatch or replay.
    await clickTravel(main);await wait(async()=> (await motion()).active==='wave','return wave');
    await clickTravel(library);await expect('game','next',library);
    await clickTravel(main);await expect('game','next',main);await finish();
    let m=await motion();assert.ok(m.rootSame&&m.retained.every(Boolean));await frame('05-rapid-return');
    const routes=await evaluate('window.__motionClicks.filter(c=>c.area).map(c=>c.area)');
    assert.deepEqual(routes,[library,main,library,main],'trusted input duplicate/loss');
    await clickVisible('[data-area-workspace-open]');await expect('area','next',main);
    await wait(async()=> (await motion()).active==='local','area local motion',1500);
    m=await motion();assert.equal(m.overlayCount,0);await frame('06-local-area');await finish();
    await clickVisible('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
    await wait(async()=> (await motion()).active==='local','facility local motion',1500);await frame('07-local-spot');await finish();
    await clickVisible('[data-next-spot-back]');await clickVisible('[data-area-workspace-leave]');await expect('game','next',main);await finish();
    // Reduced-motion real preference should preserve actual navigation.
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await clickTravel(library);await expect('game','next',library);
    m=await motion();assert.equal(m.active,null);assert.equal(m.overlayCount,0);await frame('08-reduced-motion');await finish();
    assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
    await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,fixture,method:'actual trusted input; single native wave, deterministic mid-frame screenshot pause only; independent unpaused rapid interruption; actual authored contrast via disposable fixture',evidence,routes},null,2),{flag:'wx'});
    return;
  }
  await capture('01-chat');
  await hover('[data-next-game-hud] [data-service=inventory]');await capture('02-hud-hover');
  await hover('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');await capture('03-facility-hover');
  await clickVisible('[data-area-workspace-open]');await expect('area','next',main);await capture('04-area');
  await clickVisible('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');await wait(()=>available('[data-next-spot-back]'),'facility focus');
  const facility=await capture('05-facility');assert.equal(facility.focus,printer);
  await hover('[data-ui-spot-card="'+printer+'"]');await capture('06-facility-detail-hover');
  await clickVisible('[data-next-spot-back]');await clickVisible('[data-area-workspace-leave]');await expect('game','next',main);
  await clickVisible('[data-area="'+library+'"]');await expect('game','next',library);await capture('07-travel-library');
  await clickVisible('[data-area="'+main+'"]');await expect('game','next',main);await capture('08-travel-main');
  await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-recipe-open]');await clickVisible('.theme-lab [data-live-preview]');
  const old=(await state()).primary;const key=async(key,code)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code})};
  await clickVisible('.theme-lab [data-palette]');await key('Home',36);await key('ArrowDown',40);await key('ArrowDown',40);await key('Enter',13);
  await wait(async()=> (await state()).primary!==old,'actual palette change');await capture('09-palette-preview');
  await clickVisible('.theme-lab [data-close]');await capture('10-palette-game');
  await clickVisible('[data-next-hud-menu-toggle]');await clickVisible('[data-next-game-hud] [data-service=records]');await expect('service');await capture('11-records');
  await clickVisible('[data-service=game]');await expect('game','next',main);
  await clickVisible('[data-next-legacy-tool=enh]');await expect('game','legacy',main);await capture('12-enhancement-legacy');
  const enh='[data-ui-enhancement-card]';
  if(await hover(enh))await capture('13-enhancement-hover');
  await clickVisible('[data-column-action="tools:spot"]');await expect('game','next',main);await capture('14-return-from-enhancement');
  await clickVisible('[data-workspace-navigation=contacts]');await expect('contacts','legacy',main);await capture('15-contacts-legacy');
  await clickVisible('[data-contacts-workspace-leave]');await expect('game','next',main);await capture('16-contacts-return');
  assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
  await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'actual formal isolated /game, native pointer/keyboard, screenshot and DOM read after two frames; baseline observations, not performance benchmark',evidence},null,2),{flag:'wx'});
}