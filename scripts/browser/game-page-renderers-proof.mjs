import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {enterOffice} from './editor-theme-proof.mjs';

// Real player navigation only. The runner supplies an isolated Chrome profile
// and a production build; no application state is written through CDP.
export async function runGamePageRenderersProof(api) {
  const {send,evaluate,wait,clickVisible}=api;
  const evidence=[];
  const exists=selector=>evaluate('Boolean(document.querySelector('+JSON.stringify(selector)+'))');
  const settle=()=>evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  const read=()=>evaluate(`(()=>{
    const app=document.querySelector('#app');
    const root=document.querySelector('[data-game-page-renderer="next"][data-game-page="records"]:not(#app)');
    const rect=root?.getBoundingClientRect();
    const recordVars=element=>element?Array.from(element.style).filter(key=>key.startsWith('--record-')).sort():[];
    return {renderer:app?.dataset.gamePageRenderer,preference:app?.dataset.gamePagePreference,
      page:app?.dataset.gamePage,recordsRoot:Boolean(root),globalScanner:document.documentElement.hasAttribute('data-theme-next'),
      count:document.querySelector('[data-records-character-count]')?.textContent?.trim(),
      counts:Object.fromEntries(Array.from(document.querySelectorAll("[data-records-count]"),el=>[el.dataset.recordsCount,el.textContent.trim()])),groups:document.querySelectorAll('[data-achievement-groups]').length,
      portals:document.querySelectorAll('[data-next-page-portal=records]').length,
      globalVars:recordVars(document.documentElement),appVars:recordVars(app),localVars:recordVars(root),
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
    if(records){
      assert.equal(state.groups,1,'achievement projection repeated or missing');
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
  const route=name=>clickVisible('[data-service='+name+']');
  const returnGame=async()=>route('game');
  const enterRecords=async()=>{await route('settings');await route('records');};

  await enterOffice(api);
  await screenshot('01-office-default',await expectPage('legacy','legacy'));
  await prefer('next');
  await screenshot('02-office-next-preference-fallback',await expectPage('legacy','next'));
  await enterRecords();
  const next=await expectPage('next','next',true);
  for(const selector of ['[data-service=game]','[data-service=settings]','[data-service=saves]','[data-theme-lab]','#collection-modal'])assert.ok(await exists(selector),'missing action '+selector);
  await screenshot('03-records-next',next);
  const paintShape=()=>evaluate(`(()=>{
    const main=document.querySelector('.next-records'), card=main.querySelector('.next-records-intro');
    const style=getComputedStyle(card), rect=card.getBoundingClientRect();
    return {primary:main.style.getPropertyValue('--record-primary'),background:style.backgroundColor,
      shape:{radius:style.borderRadius,width:rect.width,height:rect.height,x:rect.x,y:rect.y}};
  })()`);
  const beforePaint=await paintShape();
  await openTheme();
  await clickVisible('.theme-lab [data-recipe-open]');
  await clickVisible('.theme-lab [data-live-preview]');
  await clickVisible('.theme-lab [data-palette]');
  async function key(key,code){for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});}
  await key('Home',36);await key('ArrowDown',40);await key('ArrowDown',40);await key('Enter',13);
  await wait(()=>evaluate("document.querySelector('.theme-lab [data-palette]')?.value==='yellow'"),'native palette selection did not reach yellow');
  await wait(async()=>{const current=await paintShape();return current.primary!==beforePaint.primary&&current.background!==beforePaint.background;},'Next page paint did not update');
  const replacement=await paintShape();
  assert.deepEqual(replacement.shape,beforePaint.shape,'theme replacement changed card geometry');
  await screenshot('03b-records-palette-yellow',{...(await expectPage('next','next',true)),beforePaint,replacement});
  await clickVisible('.theme-lab [data-close]');
  await wait(async()=> (await paintShape()).primary===beforePaint.primary,'closing recipe preview did not restore original colors');
  await clickVisible('#collection-modal');
  await wait(()=>exists('[data-next-page-portal=records]'),'collection modal did not mount scoped portal');
  const portal=await read();
  assert.equal(portal.portals,1,'duplicate Next records portal');
  await screenshot('04-records-collection',portal);
  await clickVisible('[data-next-page-portal=records] [data-collection-tab]:last-of-type');
  assert.ok(await exists('[data-next-page-portal=records] [data-collection-character-list]'),'collection tab did not show character data');
  await clickVisible('[data-next-page-portal=records] [data-collection-tab]:first-of-type');
  await clickVisible('[data-next-page-portal=records] .modal-close');
  await wait(async()=>!(await exists('[data-next-page-portal=records]')),'record portal not retired');
  await expectPage('next','next',true);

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
  await send('Emulation.clearDeviceMetricsOverride');
  await route('saves');
  await screenshot('06-saves-fallback',await expectPage('legacy','next'));
  await route('settings');
  await route('records');
  const nextAgain=await expectPage('next','next',true);
  assert.equal(nextAgain.count,next.count,'returning records changed collection data');
  await screenshot('07-records-return',nextAgain);
  await prefer('legacy');
  const legacy=await expectPage('legacy','legacy');
  assert.deepEqual(legacy.counts,next.counts,'Legacy records and Next records disagree');
  assert.equal(legacy.groups,1);
  await screenshot('08-records-legacy',legacy);
  await prefer('next');
  const restored=await expectPage('next','next',true);
  assert.equal(restored.count,next.count);
  await screenshot('09-records-next-again',restored);
  await returnGame();
  const last=await expectPage('legacy','next');
  assert.equal(last.activeInit,next.activeInit,'renderer navigation changed active game');
  await screenshot('10-office-return',last);
  await writeFile('.test-artifacts/game-page-renderers-proof.json',JSON.stringify(evidence,null,2));
}
