import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function runGameNativeMotionProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_NATIVE_MOTION_STAGE??'prototype';assert.match(stage,/^[a-z0-9-]+$/);
  const base='.test-artifacts/game-native-motion-'+stage,evidence=[];
  const browser=await send('Browser.getVersion'),viewport={width:1600,height:900,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const animations=()=>evaluate(`document.getAnimations().map(a=>({name:a.animationName??null,currentTime:a.currentTime,playState:a.playState,pseudo:a.effect?.pseudoElement??null,target:a.effect?.target?.tagName,delay:a.effect?.getTiming().delay,duration:a.effect?.getTiming().duration,keyframes:a.effect?.getKeyframes().map(k=>({opacity:k.opacity,clipPath:k.clipPath,transform:k.transform}))}))`);
  async function snap(name,data={}){
    await settle();const s=await animations(),file=base+'-'+name+'.png',image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});evidence.push({name,file,...data,animations:s});console.log('NATIVE',name,JSON.stringify({count:s.length,names:[...new Set(s.map(a=>a.name))],...data}));
  }
  if(stage==='prototype'){
    const url=await evaluate('location.origin+"/prototypes/afterclass/AronaClicker.html"');
    await send('Page.navigate',{url});await wait(()=>evaluate('!!document.querySelector(".gameHud")&&!!document.querySelector("[data-act=switch]")'),'offline prototype loaded');
    assert.ok(await evaluate('typeof document.startViewTransition==="function"'),'native View Transition required');
    await evaluate(`window.__sampleRipple={start:[],ready:[],end:[]};for(const n of ['start','ready','end'])document.addEventListener('afterclass:ripple-'+n,e=>window.__sampleRipple[n].push(e.detail));window.__samplePanes=[...document.querySelectorAll('[data-pane]')];true`);
    await snap('01-old',{url});
    await clickVisible('[data-act=switch]');await wait(()=>evaluate('window.__sampleRipple.ready.length>0'),'prototype native transition ready');
    await evaluate(`window.__sampleAnimation=document.getAnimations().filter(a=>a.animationName?.startsWith('ac-'));for(const a of window.__sampleAnimation)a.pause()`);
    const click=await evaluate('window.__sampleRipple.start.at(-1)');
    for(const t of [0,70,250,500]){
      await evaluate(`window.__sampleAnimation.forEach(a=>a.currentTime=${t})`);
      await snap('02-'+t+'ms',{time:t,click,clip:await evaluate("getComputedStyle(document.documentElement,'::view-transition-new(root)').clipPath"),panes:await evaluate("window.__samplePanes.every((n,i)=>n===document.querySelectorAll('[data-pane]')[i])")});
    }
    await evaluate('window.__sampleAnimation.forEach(a=>a.play())');
    await wait(()=>evaluate('!document.documentElement.hasAttribute("data-ac-ripple")'),'prototype visual cleanup');
    await snap('03-final',{clean:await evaluate('!document.querySelector("#afterclass-ripple-plan")&&!document.querySelector("[style*=view-transition-name]")'),panes:await evaluate("window.__samplePanes.every((n,i)=>n===document.querySelectorAll('[data-pane]')[i])"),events:await evaluate('window.__sampleRipple')});
    await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'existing independent Afterclass HTML served unchanged; real trusted click; actual native CSSAnimation currentTime paused and sampled at fixed times',evidence},null,2),{flag:'wx'});
    return;
  }
  const available=s=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e||e.matches(":disabled,[aria-disabled=true]"))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0})()');
  const state=()=>evaluate(`(()=>{
    const q=s=>document.querySelector(s),root=q('[data-next-page-root]'),view=__ui.game.getView(),pane=q('.chat-pane'),labels=[...root?.querySelectorAll('[data-next-motion-piece]')??[]];
    return {route:__ui.workspaceLocation().route.kind,renderer:q('#app')?.dataset.gamePageRenderer,area:view.currentAreaId,owner:__ui.panelState.conversationVariantId??null,focus:__ui.panelState.nextAreaSpotId??null,
      rootRect:root?.getBoundingClientRect().toJSON(),viewport:{w:innerWidth,h:innerHeight},hidden:document.hidden,api:typeof document.startViewTransition,
      marker:document.documentElement.dataset.nextPlayTransition??null,active:root?.dataset.nextMotionActive??null,
      clip:getComputedStyle(document.documentElement,'::view-transition-new(root)').clipPath,
      style:!!q('[data-next-play-transition-style]'),manualOverlay:!!q('[data-next-motion-overlay]'),
      named:[...root?.querySelectorAll('[style*="view-transition-name"]')??[]].filter(n=>n.style.getPropertyValue('view-transition-name').startsWith('next-play-')).map(n=>({key:n.dataset.nextMotionPiece,rect:n.getBoundingClientRect().toJSON(),name:n.style.getPropertyValue('view-transition-name')})),
      candidates:labels.length,paneOwner:pane?.dataset.chatOwner??null,scroll:q('[data-next-area-detail-scroll]')?.scrollTop??q('.chat-stream')?.scrollTop??null,
      retained:window.__nativeNodes?.map((n,i)=>n===q(['[data-next-page-root]','[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]'][i]))};
  })()`);
  const expect=async(kind,renderer='next')=>wait(async()=>{const s=await state();return s.route===kind&&s.renderer===renderer&&s},'expected '+kind+'/'+renderer,10000);
  const clean=async()=>{await wait(async()=>{const s=await state();return !s.marker&&!s.active&&!s.style&&!s.named.length&&!s.manualOverlay},'native transition cleanup',3000)};
  const remember=()=>evaluate(`window.__nativeNodes=['[data-next-page-root]','[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]'].map(s=>document.querySelector(s));true`);
  const nav='[data-workspace-navigation=contacts]',leave='[data-contacts-workspace-leave]';
  async function point(selector){return evaluate('(()=>{const n=document.querySelector('+JSON.stringify(selector)+');if(!n)return null;const r=n.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()')}
  async function raw(selector){const p=await point(selector);assert.ok(p,'missing native target '+selector);for(const type of ['mouseMoved','mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...p,button:type==='mouseMoved'?'none':'left',clickCount:type==='mouseMoved'?0:1});return p;}
  async function sampleWave(prefix,selector,kind){
    const click=await point(selector);await clickVisible(selector);
    const active=await wait(async()=>{const s=await state(),a=await animations();return s.marker&&a.some(x=>x.name==='next-play-root-reveal')&&s},'real native root wave',3000).catch(async error=>{console.log('NATIVE FAILURE',JSON.stringify({state:await state(),animations:await animations()}));throw error});
    assert.equal(active.manualOverlay,false);assert.ok(active.retained.every(Boolean));
    await expect(kind);
    await evaluate(`window.__nativeWaveAnimations=document.getAnimations().filter(a=>a.animationName?.startsWith('next-play-'));window.__nativeWaveAnimations.forEach(a=>a.pause());true`);
    const initial=await animations(),root=initial.filter(a=>a.name==='next-play-root-reveal');assert.equal(root.length,1,'expected one native root reveal');assert.equal(root[0].pseudo,'::view-transition-new(root)');
    assert.ok(initial.some(a=>a.name==='next-play-piece-out'&&a.pseudo?.includes('::view-transition-old'))&&initial.some(a=>a.name==='next-play-piece-in'&&a.pseudo?.includes('::view-transition-new')),'no complete old/new small-piece pseudo animations');
    for(const t of [0,70,250,500]){
      await evaluate(`window.__nativeWaveAnimations.forEach(a=>a.currentTime=${t})`);
      const s=await state();assert.ok(s.marker&&s.retained.every(Boolean)&&!s.manualOverlay);
      const circle=s.clip.match(/circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)/);
      assert.ok(circle,'native root has no circle '+s.clip);
      assert.ok(Math.abs(Number(circle[2])-click.x)<2&&Math.abs(Number(circle[3])-click.y)<2,'circle not based on trusted origin');
      await snap(prefix+'-'+t+'ms',{time:t,state:s,click});
    }
    await evaluate('window.__nativeWaveAnimations.forEach(a=>a.play())');await clean();await snap(prefix+'-final',{state:await state()});
  }
  await enterOffice(api);await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');await expect('game');
  for(let i=0;i<120;i++){
    if(await available('[data-area-workspace-open]')&&!await evaluate('__ui.game.story.isBlockingMovement()'))break;
    for(const sel of ['[data-story-choice]:not([disabled])','[data-send]:not([disabled])']){
      if(!await available(sel))continue;if(sel.includes('data-send')&&await evaluate('__ui.game.story.getSendState().mode==="idle"'))break;
      await clickVisible(sel);break;
    }
    await new Promise(r=>setTimeout(r,250));
  }
  if(stage.includes('travel')){
    await remember();const library='base:area:schale_library',main='base:area:schale_main',selector='[data-area="'+library+'"]';
    const source=await state(),click=await point(selector);
    await snap('01-travel-old',{state:source});await clickVisible(selector);
    await wait(async()=>{const s=await state(),a=await animations();return s.marker&&a.some(v=>v.name==='next-play-root-reveal')},'actual travel native wave',3000);
    await expect('game');assert.equal((await state()).area,library);
    await evaluate(`window.__nativeTravelAnimation=document.getAnimations().filter(a=>a.animationName?.startsWith('next-play-'));window.__nativeTravelAnimation.forEach(a=>{a.pause();a.currentTime=250})`);
    const mid=await state(),clip=mid.clip.match(/circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)/);
    assert.ok(clip&&Math.abs(Number(clip[2])-click.x)<2&&Math.abs(Number(clip[3])-click.y)<2&&mid.retained.every(Boolean));
    await snap('02-travel-mid',{state:mid,click});await evaluate('window.__nativeTravelAnimation.forEach(a=>a.play())');await clean();await snap('03-travel-final',{state:await state()});
    await clickVisible('[data-area="'+main+'"]');await wait(async()=> (await state()).area===main,'return main');await clean();
    const appearanceCount=await evaluate('document.querySelectorAll("[data-entity-presentation-select]").length');
    // The ordinary Base does not declare a presentation variant on the
    // office's entities. Its real palette preview is a distinct tool path.
    const current=()=>evaluate('document.querySelector("[data-next-page-root]").style.getPropertyValue("--game-primary")');
    const old=await current();await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-recipe-open]');await clickVisible('.theme-lab [data-live-preview]');
    const key=async(key,code)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code})};
    await clickVisible('.theme-lab [data-palette]');await key('Home',36);await key('ArrowDown',40);await key('ArrowDown',40);await key('Enter',13);
    await wait(async()=> (await current())!==old,'actual palette preview');const next=await current();await clickVisible('.theme-lab [data-close]');await clean();await snap('04-actual-palette',{state:await state(),old,next,appearanceCount});
    const buy='[data-next-area-right] [data-upgrade="base:spot:credit_printer"]';
    const level=()=>evaluate('__ui.game.getView().spotLevels["base:spot:credit_printer"]??0');
    if(await level()===0){await clickVisible(buy);await wait(async()=>await level()===1,'actual printer unlock')}
    await wait(()=>available(buy),'actual purchase affordable',30000);const before=await level();await clickVisible(buy);await wait(async()=>await level()===before+1,'actual single upgrade commit');await new Promise(r=>setTimeout(r,220));assert.equal(await level(),before+1);
    await snap('05-single-upgrade',{state:await state(),before,after:await level()});
    assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
    await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'actual Base native travel plus palette preview (distinct from unavailable authored entity variant) and ordinary paid single upgrade; no data injection',evidence},null,2),{flag:'wx'});return;
  }
  await clickVisible('[data-next-area-right] [data-upgrade="base:spot:abydos_student_recruitment"]');
  await wait(()=>evaluate("['Hoshino','Serika','Shiroko'].every(id=>__ui.game.rosterSystem.isOwned(__ui.game.state,id))"),'actual free facilities grant');
  await clickVisible('[data-area-workspace-open]');await expect('area');await clean();await remember();
  // A real middle scroll of the facility gallery (if overflow exists).
  const scroll=await evaluate('(()=>{const n=document.querySelector("[data-next-area-detail-scroll]"),r=n.getBoundingClientRect();return {h:n.clientHeight,sh:n.scrollHeight,x:r.x+r.width/2,y:r.y+r.height/2}})()');
  if(scroll.sh>scroll.h+1){await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:scroll.x,y:scroll.y,deltaX:0,deltaY:120});await new Promise(r=>setTimeout(r,200))}
  const source=await state();await snap('01-formal-old',{state:source});
  await sampleWave('02-forward',nav,'contacts');
  // A real student selection gives the reverse wave actual old portrait/summary.
  await clickVisible("[data-select-variant=\"base:variant:hoshino\"]");await wait(async()=> (await state()).owner==="base:variant:hoshino",'actual student');await clean();await snap('03-student',{state:await state()});
  if(await evaluate('__ui.game.story.isBlockingMovement()'))throw Error('actual Hoshino story blocks leaving; do not bypass');
  await sampleWave('04-reverse',leave,'area');
  assert.ok(Math.abs((await state()).scroll-source.scroll)<=2,'actual Area scroll not recovered');
  // Real click in-flight is not synthetic replay. When the browser cannot
  // safely hit a not-yet-revealed button it may consume exactly that click.
  await raw(nav);await wait(async()=> (await state()).route==='contacts','rapid forward route');
  const p=await raw(leave);await clean();
  const interrupted=await state();assert.ok(['area','contacts'].includes(interrupted.route));
  if(interrupted.route==='contacts')await clickVisible(leave);
  await expect('area');await clean();await snap('05-rapid-interrupt',{state:await state(),interruptedRoute:interrupted.route,point:p});
  // Reduced motion and no API must use the same real interaction path.
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await clickVisible(nav);await expect('contacts');assert.equal((await state()).marker,null);await clean();
  await clickVisible(leave);await expect('area');await snap('06-reduced',{state:await state()});
  await send('Emulation.setEmulatedMedia',{features:[]});
  await evaluate('window.__nativeStart=Document.prototype.startViewTransition;Document.prototype.startViewTransition=undefined');
  await clickVisible(nav);await expect('contacts');assert.equal((await state()).marker,null);
  await clickVisible(leave);await expect('area');await clean();await snap('07-no-api',{state:await state()});
  await evaluate('Document.prototype.startViewTransition=window.__nativeStart;delete window.__nativeStart');
  await clickVisible('[data-area-workspace-leave]');await expect('game');await clean();
  assert.ok(await available('[data-send]'),'real ordinary Click no longer available');
  await snap('08-return-game',{state:await state()});
  assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
  await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'ordinary Base, native pointer inputs; actual native view-transition pseudo animation paused only for 0/70/250/500ms sample; ordinary rapid/reduced/noAPI routes unpaused',evidence},null,2),{flag:'wx'});
}