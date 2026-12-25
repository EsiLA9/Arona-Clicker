import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {enterOffice} from './editor-theme-proof.mjs';
import {runGameAreaHeroProof} from './game-area-hero-proof.mjs';

// Real player navigation only. The runner supplies an isolated Chrome profile
// and a production build; no application state is written through CDP.
export async function runGamePageRenderersProof(api) {
  const {send,evaluate,wait,clickVisible}=api;
  const evidence=[];
  let legacyCollectionFailure;
  const hud='[data-next-game-hud]', bag=hud+' [data-service=inventory]', menuToggle=hud+' [data-next-hud-menu-toggle]', menu=hud+' [data-next-hud-menu]';
  const exists=selector=>evaluate('Boolean(document.querySelector('+JSON.stringify(selector)+'))');
  const settle=()=>evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  const read=()=>evaluate(`(()=>{
    const app=document.querySelector('#app');
    const root=document.querySelector('[data-next-page-root][data-game-page="records"]');
    const rect=root?.getBoundingClientRect();
    const gameVars=element=>element?Array.from(element.style).filter(key=>key.startsWith('--game-')).sort():[];
    return {renderer:app?.dataset.gamePageRenderer,preference:app?.dataset.gamePagePreference,storedPreference:localStorage.getItem('acprogram.game-page-renderer.v1'),
      page:app?.dataset.gamePage,recordsRoot:Boolean(root),globalScanner:document.documentElement.hasAttribute('data-theme-next'),
      count:document.querySelector('[data-records-character-count]')?.textContent?.trim(),
      counts:Object.fromEntries(Array.from(document.querySelectorAll("[data-records-count]"),el=>[el.dataset.recordsCount,el.textContent.trim()])),groups:document.querySelectorAll('[data-achievement-groups]').length,
      category:root?.querySelector('[data-next-records-part="left"] [data-next-records-category][aria-pressed=true]')?.dataset.nextRecordsCategory,
      scope:root?.querySelector('[data-next-records-scope][aria-pressed=true]')?.dataset.nextRecordsScope,
      achievements:Array.from(document.querySelectorAll('[data-achievement-groups] [data-achievement-id]'),el=>el.dataset.achievementId).sort(),
      modelAchievements:__ui.game.getAchievementView().map(x=>x.id).sort(),
      achievementEmpty:document.querySelectorAll('[data-achievement-groups] [data-achievement-empty]').length,
      portals:document.querySelectorAll('[data-next-page-portal]').length,
      globalVars:gameVars(document.documentElement),appVars:gameVars(app),localVars:gameVars(root),
      viewport:{width:innerWidth,height:innerHeight},rect:rect?{x:rect.x,y:rect.y,width:rect.width,height:rect.height}:null,
      scroll:{document:document.documentElement.scrollWidth,app:app?.scrollWidth},
      activeInit:__ui.game.state.activeInit};
  })()`);
  async function expectPage(renderer,preference,records=false) {
    await wait(async()=>{
      const state=await read();
      return state.renderer===renderer&&state.preference===preference&&state.recordsRoot===records;
    },'Expected '+renderer+'/'+preference+' records='+records,10000);
    await settle();
    const state=await read();
    assert.equal(state.globalScanner,false,'ordinary game enabled global Next scanner');
    assert.deepEqual(state.globalVars,[],'records variables leaked onto html');
    assert.deepEqual(state.appVars,[],'records variables leaked onto #app');
    assert.equal(state.portals,0,'unexpected retained Next records portal');
    if(preference==='next'||state.storedPreference!==null)assert.equal(state.storedPreference,preference,'actual page fallback rewrote the stored player preference');
    if(records){
      assert.ok(state.category,'missing active Records category');
      assert.equal(state.groups,state.category==='achievements'?1:0,'achievement projection repeated or mounted outside its category');
      if(state.category==='achievements'&&state.scope==='all'){
        assert.deepEqual(state.achievements,state.modelAchievements,'achievement rows differ from real discovered read model');
        assert.equal(new Set(state.achievements).size,state.achievements.length,'duplicate achievement rows');
        assert.equal(state.achievementEmpty,state.modelAchievements.length?0:1,'wrong achievement empty state');
      }
      assert.ok(state.rect?.width>0&&Math.abs(state.rect.height-state.viewport.height)<2,'Next page root not visible');
      assert.ok(state.localVars.length>0,'Next page has no scoped paint variables');
      assert.ok(await exists('[data-next-records-scroll]'),'missing owned records scroll surface');
    }
    return state;
  }
  async function screenshot(name,state){
    const path='.test-artifacts/game-page-renderers-'+name+'.png';
    const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(path,Buffer.from(image.data,'base64'));
    evidence.push({name,path,...state});
    await writeFile('.test-artifacts/game-page-renderers-proof.partial.json',JSON.stringify(evidence,null,2));
    console.log('PAGE RENDERER',name,JSON.stringify(state));
  }
  async function openTheme(){
    const visible=await evaluate("document.querySelector('[data-theme-lab]')?.getBoundingClientRect().width>0 && getComputedStyle(document.querySelector('[data-theme-lab]')).visibility!=='hidden'");
    if(!visible)await clickVisible('#theme-palette-btn');
    await clickVisible('[data-theme-lab]');
    await wait(()=>exists('.theme-lab [data-pipeline=next]'),'ThemeTool not reached');
  }
  async function prefer(mode){
    await openTheme();
    await clickVisible('.theme-lab [data-pipeline='+mode+']');
    await clickVisible('.theme-lab [data-close]');
    await settle();
  }
  const route=async name=>{
    if((name==='saves'||name==='settings')&&await exists(hud)){
      if(!await exists(menu+':not([hidden])'))await clickVisible(menuToggle);
      return clickVisible(menu+' [data-service='+name+']');
    }
    return clickVisible('[data-service='+name+']');
  };
  const rectOf=selector=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};})()');
  const hudPaint=prototype=>evaluate(`(()=>{
    const root=document.querySelector('${prototype?'.gameHud:not(.floating)':'[data-next-game-hud]'}');
    const round=root.querySelector('${prototype?'.hudRound':'.next-hud-round'}'),heading=root.querySelector('h1'),symbol=round.querySelector('svg');
    const icon=root.querySelector('${prototype?'.hudIcon':'.next-hud-icon'} svg'),r=round.getBoundingClientRect(),hr=root.getBoundingClientRect();
    const rs=getComputedStyle(round),hs=getComputedStyle(heading),ss=getComputedStyle(symbol),is=getComputedStyle(icon);
    return {rect:{x:r.x,y:r.y,width:r.width,height:r.height},offset:{x:r.x-hr.x,y:r.y-hr.y},
      round:{background:rs.backgroundColor,border:rs.borderTopWidth,borderColor:rs.borderTopColor,radius:rs.borderRadius,shadow:rs.boxShadow,color:rs.color},
      heading:hs.color,underline:getComputedStyle(heading,'::after').backgroundColor,
      svg:{color:ss.color,stroke:ss.stroke},actionSvg:{color:is.color,stroke:is.stroke}};
  })()`);
  const luminance=color=>{
    const m=/^rgba?\((\d+(?:\.\d+)?)[, ]+\s*(\d+(?:\.\d+)?)[, ]+\s*(\d+(?:\.\d+)?)(?:[, /]+\s*([\d.]+))?\)$/.exec(color);
    assert.ok(m&&(!m[4]||Number(m[4])>.95),'not an opaque RGB color: '+color);
    return .2126*Number(m[1])+.7152*Number(m[2])+.0722*Number(m[3]);
  };
  function assertHudPaint(paint,prototype=false){
    assert.ok(Math.abs(paint.rect.width-49)<1&&Math.abs(paint.rect.height-49)<1,'round return control is not 49×49');
    assert.equal(paint.round.border,prototype?'3px':'0px','round return border differs from its renderer design: '+JSON.stringify(paint));
    assert.equal(paint.round.radius,'50%','return control not circular');
    assert.ok(luminance(paint.round.background)<130,'round return background is not dark');
    if(prototype)assert.ok(luminance(paint.round.borderColor)>180,'prototype round return rim is not light');
    assert.notEqual(paint.round.shadow,'none','round return shadow missing');
    assert.ok(luminance(paint.svg.color)>180,'round arrow not light');
    assert.equal(paint.svg.color,paint.round.color,'round SVG does not inherit actual foreground');
    assert.equal(paint.actionSvg.color,paint.heading,'HUD action icon color does not follow title');
  }
  const at=async selector=>{
    const r=await rectOf(selector);assert.ok(r&&r.width>0&&r.height>0,'no visible geometry for '+selector);
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const move=async selector=>send('Input.dispatchMouseEvent',{type:'mouseMoved',...await at(selector)});
  async function clickSvg(selector){
    const point=await evaluate('(()=>{const button=document.querySelector('+JSON.stringify(selector)+');const r=button?.getBoundingClientRect();if(!r)return null;for(let y=Math.ceil(r.top);y<r.bottom;y++)for(let x=Math.ceil(r.left);x<r.right;x++){const hit=document.elementFromPoint(x+.5,y+.5);if(hit?.matches("svg path, svg rect, svg circle, svg line, svg polyline, svg polygon")&&button.contains(hit))return{x:x+.5,y:y+.5};}return null;})()');
    assert.ok(point,'SVG hit target missing: '+selector);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
  }
  async function hoverProof(selector,label){
    await move(selector);
    const tipSelector=selector+' [data-next-hud-tip]:not([hidden])';
    await wait(()=>exists(tipSelector),'missing hover hint '+label);
    await settle();
    const button=await rectOf(selector),tip=await rectOf(tipSelector);
    const visible=await evaluate('Array.from(document.querySelectorAll("[data-next-hud-tip]:not([hidden])"),e=>e.textContent.trim())');
    assert.deepEqual(visible,[label],'rapid hover left a stale hint');
    assert.ok(Math.abs(button.width-40)<1&&Math.abs(button.height-39)<1,'HUD icon size');
    assert.ok(tip.width>0&&tip.height>0&&tip.x>=0&&tip.right<=(await read()).viewport.width+1,'hint not visible/in viewport');
    const expectedLeft=Math.min(Math.max(0,button.x+button.width/2-tip.width/2),(await read()).viewport.width-tip.width);
    assert.ok(Math.abs(tip.x-expectedLeft)<8,'hint not centered under its button');
    assert.ok(tip.y>=button.bottom-1&&tip.y-button.bottom<=16,'hint is not directly below its button');
    const style=await evaluate('(()=>{const e=document.querySelector('+JSON.stringify(tipSelector)+');const s=getComputedStyle(e);return {radius:s.borderRadius,pointerEvents:s.pointerEvents,boxShadow:s.boxShadow};})()');
    assert.equal(style.pointerEvents,'none','hint intercepts mouse input');
    return {button,tip,visible,style};
  }
  const returnGame=async()=>route('game');
  const enterRecords=async()=>{await route('settings');await clickVisible('[data-next-settings-home] [data-service=records]');};
  const category=async name=>{
    const selector='[data-next-records-part="left"] [data-next-records-category='+name+']';
    if((await read()).category!==name)await clickVisible(selector);
    await wait(async()=> (await read()).category===name,'Records category '+name+' did not activate');
    return expectPage('next','next',true);
  };
  const proveAchievements=async name=>{
    await category('achievements');
    if((await read()).scope!=='all')await clickVisible('[data-next-records-scope=all]');
    const actual=await expectPage('next','next',true);
    assert.equal(actual.scope,'all');
    await screenshot(name,actual);
    return actual;
  };

  const wide={width:1418,height:902,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',wide);
  await enterOffice(api);
  await screenshot('01-office-default',await expectPage('legacy','legacy'));
  await prefer('next');
  await screenshot('02-office-next',await expectPage('next','next'));
  await runGameAreaHeroProof(api,{screenshot,prefer,openTheme});
  await enterRecords();
  const next=await category('overview');
  const nextAchievements=await proveAchievements('03a-records-achievements');
  await category('overview');
  for(const selector of ['[data-service=game]','[data-service=inventory]','[data-service=settings]','[data-service=saves]','[data-theme-lab]',hud,menuToggle])assert.ok(await exists(selector),'missing action '+selector);
  const defaultHud=await hudPaint(false);assertHudPaint(defaultHud);
  await screenshot('03-records-next',{...next,hudPaint:defaultHud});
  const hudRect=await rectOf(hud);
  assert.ok(Math.abs(hudRect.height-55)<1,'HUD common topbar height');
  const bagHover=await hoverProof(bag,'背包');
  await screenshot('03c-records-hud-bag-hover',{...await read(),bagHover});
  const menuHover=await hoverProof(menuToggle,'功能菜单');
  await screenshot('03d-records-hud-menu-hover',{...await read(),menuHover});
  await move(bag);await move(menuToggle);await move(bag);
  await hoverProof(bag,'背包');
  await clickSvg(menuToggle);
  await wait(()=>exists(menu+':not([hidden])'),'HUD menu not opened by SVG click');
  assert.equal(await evaluate('document.querySelector('+JSON.stringify(menuToggle)+').getAttribute("aria-expanded")'),'true');
  assert.equal(await evaluate('document.querySelectorAll('+JSON.stringify(menu+':not([hidden])')+').length'),1,'multiple HUD menus');
  assert.equal(await evaluate('document.querySelectorAll("[data-next-hud-tip]:not([hidden])").length'),0,'tooltip hovered over open menu');
  await screenshot('03e-records-hud-menu-open',await read());
  await clickVisible('[data-next-records-heading]');
  await wait(()=>exists(menu+'[hidden]'),'outside click did not dismiss HUD menu');
  await evaluate("window.__hudTrustedClicks=[];document.addEventListener('click',e=>{const button=e.target.closest('[data-next-game-hud] [data-service=inventory]');if(button)window.__hudTrustedClicks.push({trusted:e.isTrusted,svg:e.target.matches('svg path,svg rect,svg circle,svg line,svg polyline,svg polygon')});},{capture:true,once:false})");
  await clickSvg(bag);
  await wait(()=>evaluate('__ui.panelState.service==="inventory"'),'HUD bag SVG did not navigate to actual inventory');
  const inventory=await expectPage('next','next');
  assert.ok(await exists('[data-next-inventory-page]'),'native inventory did not mount');
  assert.deepEqual(await evaluate('window.__hudTrustedClicks'),[{trusted:true,svg:true}],'bag click was duplicated or not delivered through SVG');
  await screenshot('03f-inventory-next',inventory);
  await clickVisible(hud+' .next-hud-round[data-service=game]');
  await screenshot('03g-inventory-back-game',await expectPage('next','next'));
  await enterRecords();
  const afterBag=await category('overview');
  assert.deepEqual(afterBag.counts,next.counts,'inventory roundtrip changed records data');
  const paintShape=()=>evaluate(`(()=>{
    const main=document.querySelector('.next-records'), card=main.querySelector('[data-next-records-scroll] .next-records-card [data-records-count=students]')?.closest('.next-records-card');
    const style=getComputedStyle(card), rect=card.getBoundingClientRect();
    return {primary:main.style.getPropertyValue('--game-primary'),background:style.backgroundColor,
      shape:{radius:style.borderRadius,width:rect.width,height:rect.height,x:rect.x,y:rect.y}};
  })()`);
  const beforePaint=await paintShape(),beforeHud=await hudPaint(false);assertHudPaint(beforeHud);
  await openTheme();
  await clickVisible('.theme-lab [data-recipe-open]');
  await clickVisible('.theme-lab [data-live-preview]');
  await clickVisible('.theme-lab [data-palette]');
  async function key(key,code){for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});}
  await key('Home',36);await key('ArrowDown',40);await key('ArrowDown',40);await key('Enter',13);
  await wait(()=>evaluate("document.querySelector('.theme-lab [data-palette]')?.value==='yellow'"),'native palette selection did not reach yellow');
  await wait(async()=>{const current=await paintShape();return current.primary!==beforePaint.primary&&current.background!==beforePaint.background;},'Next page paint did not update');
  const replacement=await paintShape(),yellowHud=await hudPaint(false);assertHudPaint(yellowHud);
  assert.deepEqual(yellowHud.rect,beforeHud.rect,'palette changed round geometry');
  assert.notEqual(yellowHud.round.background,beforeHud.round.background,'palette did not change round background');
  assert.notEqual(yellowHud.heading,beforeHud.heading,'palette did not change HUD heading');
  assert.notEqual(yellowHud.actionSvg.color,beforeHud.actionSvg.color,'palette did not change action SVG color');
  assert.deepEqual(replacement.shape,beforePaint.shape,'theme replacement changed card geometry');
  await screenshot('03b-records-palette-yellow',{...(await expectPage('next','next',true)),beforePaint,replacement,beforeHud,yellowHud});
  await clickVisible('.theme-lab [data-close]');
  await wait(async()=> (await paintShape()).primary===beforePaint.primary,'closing recipe preview did not restore original colors');
  await category('characters');
  assert.ok(await exists('[data-next-records-part=center]'),'owned character listing surface missing');
  await screenshot('04-records-characters',await read());
  const afterCategories=await proveAchievements('04a-records-achievements-return');
  assert.deepEqual(afterCategories.achievements,nextAchievements.achievements,'collection category navigation changed achievements');
  await category('overview');

  await send('Emulation.setDeviceMetricsOverride',{width:960,height:480,deviceScaleFactor:1,mobile:false});
  await settle();
  const narrow=await expectPage('next','next',true);
  assert.ok(narrow.rect.width<=narrow.viewport.width+1,'records root exceeds viewport');
  assert.ok(narrow.scroll.document<=narrow.viewport.width+1,'whole page scrolls horizontally');
  const beforeScroll=await evaluate("document.querySelector('[data-next-records-scroll]').scrollTop");
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:450,y:362,deltaX:0,deltaY:440});
  await wait(()=>evaluate("document.querySelector('[data-next-records-scroll]').scrollTop>0"),'scroll input did not reach records viewport');
  const afterScroll=await evaluate("document.querySelector('[data-next-records-scroll]').scrollTop");
  assert.ok(afterScroll>beforeScroll,'records viewport did not scroll');
  await screenshot('05-records-narrow',{...narrow,beforeScroll,afterScroll});
  await hoverProof(menuToggle,'功能菜单');
  await send('Emulation.setDeviceMetricsOverride',wide);
  await route('saves');
  await screenshot('06-saves-next',await expectPage('next','next'));
  assert.ok(await exists('[data-saves-action=save]'),'native save page missing');
  // Next Records now uses native categories, so use the actual Next Saves
  // confirmation to prove that mounted modal paint follows its owner.
  await openTheme();
  await clickVisible('.theme-lab [data-recipe-open]');
  await clickVisible('.theme-lab [data-live-preview]');
  await clickVisible('.theme-lab [data-palette]');
  await key('Home',36);await key('ArrowDown',40);await key('ArrowDown',40);await key('Enter',13);
  await wait(()=>evaluate("document.querySelector('.theme-lab [data-palette]')?.value==='yellow'"),'save owner yellow draft');
  await wait(()=>evaluate("document.querySelector('[data-next-page-root]').style.getPropertyValue('--game-primary')!=="+JSON.stringify(beforePaint.primary)),'save owner palette did not change');
  const grip=await at('.theme-lab [data-grip]');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...grip});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...grip,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:48,y:grip.y,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:48,y:grip.y,button:'left',buttons:0,clickCount:1});
  await wait(()=>evaluate("!!document.querySelector('[data-saves-action=reset]:not([disabled])')"),'save confirmation source available');
  await clickVisible('[data-saves-action=reset]');
  await wait(()=>exists('[data-next-page-portal] [data-modal-action=saves-confirm]'),'Next saves scoped confirmation did not mount');
  const yellowPortal=await evaluate(`(()=>{
    const root=document.querySelector('[data-next-page-root]'),portal=document.querySelector('[data-next-page-portal]'),panel=portal.querySelector('.modal-panel');
    const read=e=>Object.fromEntries(['primary','paper','paper-ink'].map(k=>[k,e.style.getPropertyValue('--game-'+k)]));
    return {owner:read(root),portal:read(portal),background:getComputedStyle(panel).backgroundColor,ink:getComputedStyle(panel).color};
  })()`);
  assert.deepEqual(yellowPortal.portal,yellowPortal.owner,'Next confirmation portal did not follow its owner palette');
  assert.ok(yellowPortal.ink&&yellowPortal.background!==yellowPortal.ink,'portal foreground did not render');
  assert.equal((await read()).portals,1,'duplicate saves portal');
  await screenshot('06a-saves-confirmation-yellow',{...await read(),yellowPortal});
  await clickVisible('[data-next-page-portal] .modal-close');
  await wait(async()=>!(await exists('[data-next-page-portal]')),'saves portal did not retire');
  await clickVisible('.theme-lab [data-close]');

  await enterRecords();
  const nextAgain=await category('overview');
  assert.equal(nextAgain.count,next.count,'returning records changed collection data');
  await screenshot('07-records-return',nextAgain);
  await prefer('legacy');
  const legacy=await expectPage('legacy','legacy');
  assert.deepEqual(legacy.counts,Object.fromEntries(Object.entries(next.counts).filter(([k])=>['students','stories','spots','items'].includes(k))),'Legacy records and Next records disagree');
  assert.deepEqual(legacy.achievements,nextAchievements.achievements,'Legacy and Next achievement rows differ');
  assert.equal(legacy.groups,1);
  await screenshot('08-records-legacy',legacy);
  // Legacy still advertises the collection modal. Preserve its failure as a
  // hard failure, but finish the remaining independent renderer checks.
  const {result:collectionButton}=await send('Runtime.evaluate',{expression:"document.querySelector('#collection-modal')"});
  const collectionListeners=await send('DOMDebugger.getEventListeners',{objectId:collectionButton.objectId});
  await send('Runtime.releaseObject',{objectId:collectionButton.objectId});
  await evaluate("window.__legacyCollectionClicks=[];document.addEventListener('click',event=>{if(event.target.closest('#collection-modal'))window.__legacyCollectionClicks.push({trusted:event.isTrusted,target:event.target.outerHTML})},true)");
  try{
    await clickVisible('#collection-modal');
    await wait(()=>exists('[data-collection-tab]'),'Legacy collection modal did not mount',10000);
    await clickVisible('[data-collection-tab=characters]');
    assert.ok(await exists('[data-collection-character-list]'),'Legacy collection tab did not show character data');
    await clickVisible('.modal-close');
    await wait(async()=>!(await exists('[data-collection-tab]')),'Legacy collection modal did not close');
  }catch(error){
    legacyCollectionFailure={error:String(error),listeners:collectionListeners.listeners.map(({type,useCapture,passive,once,scriptId,lineNumber})=>({type,useCapture,passive,once,scriptId,lineNumber})),
      dom:await evaluate(`(()=>({clicks:window.__legacyCollectionClicks,button:document.querySelector('#collection-modal')?.outerHTML,
        route:__ui.workspaceLocation().route,modals:[...document.querySelectorAll('.app-modal')].map(x=>x.innerText),toasts:[...document.querySelectorAll('.toast-message')].map(x=>x.innerText)}))()`),
      exceptions:api.watched.filter(row=>row.exceptionDetails)};
    await screenshot('08a-legacy-collection-failure',{...await read(),legacyCollectionFailure});
    if(await exists('.app-modal .modal-close'))await clickVisible('.app-modal .modal-close');
  }
  await prefer('next');
  const restored=await category('overview');
  const restoredAchievements=await proveAchievements('09a-records-next-achievements');
  assert.deepEqual(restoredAchievements.achievements,nextAchievements.achievements);
  await category('overview');
  assert.equal(restored.count,next.count);
  await screenshot('09-records-next-again',restored);
  await returnGame();
  const last=await expectPage('next','next');
  assert.equal(last.activeInit,next.activeInit,'renderer navigation changed active game');
  await screenshot('10-office-return',last);
  // Browser preference is personal presentation state, not a save revision.
  // The runner owns this profile exclusively; no localStorage writes from CDP.
  const preferenceKey='acprogram.game-page-renderer.v1';
  const savedPreference=()=>evaluate('localStorage.getItem('+JSON.stringify(preferenceKey)+')');
  // Save the actual office progress through the normal service first. Refreshing
  // an unsaved new game can legitimately return to the selector; the renderer
  // preference remains independent of save data and must survive that too.
  await route('saves');
  await expectPage('next','next');
  await wait(()=>evaluate('!document.querySelector("[data-saves-action=save]")?.disabled'),'native save enabled');
  const previousSave=await api.readSave();
  await clickVisible('[data-saves-action=save]');
  const checkpoint=await wait(async()=>{const row=await api.readSave();return row.save>previousSave.save&&row.active===last.activeInit&&row;},'formal office save did not commit before reload',15000);
  await screenshot('10a-saved-next',{...await read(),checkpoint});
  async function reloadPreference(mode){
    assert.equal(await savedPreference(),mode);
    const previous=await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});
    await api.ready(previous);
    await send('Emulation.setDeviceMetricsOverride',wide);
    await settle();
    const page=await expectPage(mode,mode).catch(async error=>{console.error('reload renderer',await read(),await evaluate('document.body.innerText.slice(0,1200)'));throw error;});
    assert.equal(await savedPreference(),mode,'real reload forgot the selected renderer preference');
    assert.equal(page.activeInit,last.activeInit,'reload did not restore the same formal game');
    return {...page,stored:await savedPreference(),previousTimeOrigin:previous,timeOrigin:await evaluate('performance.timeOrigin')};
  }
  await screenshot('10b-next-reload',await reloadPreference('next'));
  const restarted=await api.restartBrowser();
  assert.ok(restarted.oldExited&&restarted.sameProfile&&restarted.oldPid!==restarted.newPid,'browser process restart was not proven');
  await send('Emulation.setDeviceMetricsOverride',wide);
  await settle();
  const cold=await expectPage('next','next');
  assert.equal(await savedPreference(),'next','fresh Chrome process did not retain Next preference');
  assert.equal(cold.activeInit,last.activeInit,'cold boot did not restore the same formal game');
  await screenshot('10c-next-browser-restart',{...cold,stored:await savedPreference(),restarted});
  await prefer('legacy');
  await screenshot('10d-legacy-reload',await reloadPreference('legacy'));
  await prefer('next');
  const restoredPreference=await expectPage('next','next');
  assert.equal(await savedPreference(),'next');
  await screenshot('10e-next-restored',{...restoredPreference,stored:await savedPreference()});
  // Same Chrome viewport, production build's untouched Afterclass input. The
  // runner uses a fresh profile, so the prototype has its own initial run.
  assert.equal(api.watched.filter(row=>row.exceptionDetails).length,0,'formal page produced uncaught exceptions');
  const prototypeUrl=await evaluate('location.origin+"/prototypes/afterclass/index.html"');
  await send('Page.navigate',{url:prototypeUrl});
  await wait(()=>exists('.gameHud:not(.floating)'),'Afterclass standard HUD not visible',10000);
  await settle();
  const prototypeState=await evaluate(`(()=>{
    const hud=document.querySelector('.gameHud:not(.floating)'),r=hud.getBoundingClientRect();
    const rect=e=>e?.getBoundingClientRect().toJSON();
    const facilities=Array.from(document.querySelectorAll('.spotRow'),row=>({id:row.dataset.spot,row:rect(row),head:rect(row.querySelector('.spotName')),art:rect(row.querySelector('.spotSymbol')),price:rect(row.querySelector('.spotPurchase'))}));
    return {url:location.href,viewport:{width:innerWidth,height:innerHeight},hud:{x:r.x,y:r.y,width:r.width,height:r.height},screen:hud.dataset.screen,facilities};
  })()`);
  assert.equal(prototypeState.viewport.width,wide.width);
  assert.equal(prototypeState.viewport.height,wide.height);
  assert.ok(Math.abs(prototypeState.hud.height-hudRect.height)<1,'prototype and production HUD heights differ');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:wide.width/2,y:wide.height/2});
  await settle();
  const prototypeHud=await hudPaint(true);assertHudPaint(prototypeHud,true);
  assert.ok(Math.abs(prototypeHud.offset.x-defaultHud.offset.x)<1&&Math.abs(prototypeHud.offset.y-defaultHud.offset.y)<1,'prototype and formal round control positions differ');
  const comparison={formal:defaultHud,prototype:prototypeHud,formalImage:'.test-artifacts/game-page-renderers-03-records-next.png',prototypeImage:'.test-artifacts/game-page-renderers-11-prototype-hud.png'};
  const capturePrototype=async name=>screenshot(name,{...prototypeState,comparison});
  await capturePrototype('11-prototype-hud');
  await move('.gameHud [data-act=bag]');
  await capturePrototype('12-prototype-bag-hover');
  await move('.gameHud [data-act=menu]');
  await capturePrototype('13-prototype-menu-hover');
  await clickSvg('.gameHud [data-act=menu]');
  await wait(()=>exists('#hudMenu:not([hidden])'),'prototype menu did not open');
  await capturePrototype('14-prototype-menu-open');
  await clickSvg('.gameHud [data-act=menu]');
  await wait(()=>exists('#hudMenu[hidden]'),'prototype menu did not close');
  await clickVisible('[data-act=detail]');
  await wait(()=>exists('.areaMast'),'prototype area scene not reached');
  await settle();
  await new Promise(resolve=>setTimeout(resolve,1500)); // capture the actual settled ripple destination, not an intermediate frame
  await screenshot('area-17-prototype-detail',{url:prototypeUrl,viewport:wide,area:true});
  await writeFile('.test-artifacts/game-page-renderers-proof.json',JSON.stringify(evidence,null,2));
  assert.equal(legacyCollectionFailure,undefined,'Legacy collection workflow failed: '+JSON.stringify(legacyCollectionFailure));
}
