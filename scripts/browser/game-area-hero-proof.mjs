import assert from 'node:assert/strict';

// Formal player actions only. The caller owns the disposable Chrome, common
// screenshot/report helper and preference switch. No test pack or game-state injection.
export async function runGameAreaHeroProof(api, {screenshot,prefer,openTheme}) {
  const {send,evaluate,wait,clickVisible}=api;
  const main='base:area:schale_main',library='base:area:schale_library',
    printer='base:spot:credit_printer',terminal='base:spot:comms_terminal';
  const visible=s=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e||e.matches(":disabled,[aria-disabled=true]"))return false;const r=e.getBoundingClientRect();return !!r.width&&!!r.height&&getComputedStyle(e).visibility!=="hidden";})()');
  const state=()=>evaluate(`(()=>{
    const app=document.querySelector('#app'),root=document.querySelector('[data-next-page-root]');
    const columns=Array.from(root?.querySelectorAll('.next-area-column')??[],e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,radius:getComputedStyle(e).borderRadius};});
    const send=document.querySelector('[data-send]')?.getBoundingClientRect();
    return {viewport:{width:innerWidth,height:innerHeight},document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},
      pageHeight:root?.getBoundingClientRect().height,columns,sendBottom:send?.bottom,
      renderer:app?.dataset.gamePageRenderer,preference:app?.dataset.gamePagePreference,
      page:root?.dataset.gamePageKey??app?.dataset.gamePage,route:__ui.workspaceLocation().route,
      area:__ui.game.state.currentAreaId,init:__ui.game.state.activeInit,frames:__ui.game.state.totalFrames,
      level:__ui.game.state.spotLevels['base:spot:credit_printer']??0,
      blocked:__ui.game.story.isBlockingMovement(),portal:document.querySelectorAll('[data-next-page-portal]').length,
      chat:!!document.querySelector('.chat-pane .chat-stream')||!!document.querySelector('.chat-stream'),
      controls:document.querySelectorAll('[data-send]').length,mapPage:!!root?.querySelector('[data-next-area-map-page]')||!!root?.matches('[data-next-area-map-page]'),areaPage:!!root?.querySelector('[data-next-area-page]')||!!root?.matches('[data-next-area-page]')};
  })()`);
  const expect=async (kind,renderer='next',preference='next',area)=>{
    await wait(async()=>{const s=await state();return s.route.kind===kind&&s.renderer===renderer&&s.preference===preference&&(!area||s.area===area);},
      'expected '+[kind,renderer,preference,area].join('/'),12000);
    await settle();
    const s=await state();
    assert.equal(await evaluate('document.documentElement.hasAttribute("data-theme-next")'),false,'global Next scanner leaked into pages');
    if(renderer==='next'){
      assert.ok(kind==='area-map'?s.mapPage:s.areaPage,'Next page did not mount its own renderer: '+kind);
      assert.ok(Math.abs(s.pageHeight-s.viewport.height)<2,'area renderer does not fill the viewport');
      assert.ok(s.document.height<=s.viewport.height+1&&s.document.width<=s.viewport.width+1,'area renderer makes the document scroll');
      assert.equal(s.columns.length,3);
      assert.ok(s.columns.every(c=>Math.abs(c.y-s.columns[0].y)<1&&Math.abs(c.height-s.columns[0].height)<1&&c.radius===s.columns[0].radius),'three columns do not share the same shell geometry');
      if(kind==='game')assert.ok(s.sendBottom<=s.viewport.height,'real Click is not inside the viewport');
    }
    return s;
  };
  const actions=[];
  async function finishStory(){
    for(let i=0;i<100;i++){
      const current=await state();
      if(!current.blocked&&(current.route.kind==='area'||await visible('[data-area-workspace-open]')))return;
      const action=['[data-story-choice]:not([disabled])','[data-story-card-token]:not([aria-disabled=true])','[data-send]:not([disabled])'];
      let used;
      for(const candidate of action)if(await visible(candidate)){
        // Do not click idle discovery after the blocking story has ended.
        if(candidate.includes('data-send')&&await evaluate('document.querySelector("[data-send]")?.classList.contains("idle")'))break;
        await clickVisible(candidate);
        actions.push({candidate,area:current.area,frames:current.frames});used=true;break;
      }
      await new Promise(resolve=>setTimeout(resolve,used?220:300));
    }
    throw Error('real story controls did not release area access');
  }
  const focusSelector=id=>'[data-next-area-right] [data-next-spot-focus='+JSON.stringify(id)+']';
  const focus=async id=>clickVisible(focusSelector(id));
  const areaButton=id=>'[data-area-workspace-open='+JSON.stringify(id)+']';
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  await expect('game','next','next',main);
  assert.ok(await visible('.chat-stream'),'new chat not visible');
  await screenshot('area-01-welcome-next',await state());
  await finishStory();
  assert.ok(actions.length>0,'welcome not exercised through its visible controls');
  const chat=await expect('game','next','next',main);
  assert.equal(chat.controls,1,'welcome ended with duplicate send controls');
  await screenshot('area-02-chat-ready',{...chat,storyActions:actions});
  // Retained chat and actual tick: no synthetic update command.
  const probe=await evaluate(`(()=>{
    const root=document.querySelector('[data-next-page-root]'),stream=document.querySelector('.chat-stream');
    window.__areaRetained={root,stream,frames:__ui.game.state.totalFrames};
    return {top:stream.scrollTop,height:stream.clientHeight,content:stream.scrollHeight,rect:stream.getBoundingClientRect().toJSON()};
  })()`);
  if(probe.content>probe.height+1){
    await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:probe.rect.x+probe.rect.width/2,y:probe.rect.y+probe.rect.height/2,deltaX:0,deltaY:-350});
    await settle();
  }
  const scrolled=await evaluate('document.querySelector(".chat-stream").scrollTop');
  await wait(()=>evaluate('__ui.game.state.totalFrames>window.__areaRetained.frames'),'actual game clock did not tick',9000);
  const retained=await evaluate(`({root:window.__areaRetained.root===document.querySelector('[data-next-page-root]'),
    stream:window.__areaRetained.stream===document.querySelector('.chat-stream'),top:document.querySelector('.chat-stream').scrollTop})`);
  assert.ok(retained.root&&retained.stream,'normal tick replaced the mounted Next chat');
  if(probe.content>probe.height+1&&scrolled!==probe.top)assert.ok(Math.abs(retained.top-scrolled)<2,'normal tick displaced a user scroll');
  await screenshot('area-03-tick-retained',{...await state(),probe,scrolled,retained});

  // The facility article is a view with independent action controls, not an
  // oversized compound button. Read geometry and real economy quotes in situ.
  const purchase='[data-next-area-right] [data-upgrade='+JSON.stringify(printer)+']';
  const service='[data-next-area-right] [data-open-spot-gacha='+JSON.stringify(printer)+']';
  const facilityEvidence=()=>evaluate(`(()=>{
    const id='base:spot:credit_printer',level=__ui.game.state.spotLevels[id]??0;
    const head=document.querySelector('[data-next-area-right] [data-next-spot-focus="'+id+'"]'),article=head.closest('article.next-area-facility');
    const art=article.querySelector('.next-area-facility-symbol'),price=article.querySelector('[data-upgrade]'),
      actions=article.querySelector('.next-area-facility-actions'),produce=article.querySelector('.next-area-facility-output');
    const rect=e=>e?.getBoundingClientRect().toJSON();
    return {article:rect(article),head:rect(head),art:rect(art),priceRect:rect(price),actions:rect(actions),
      separate:head.tagName==='BUTTON'&&!head.contains(price)&&!price.contains(head)&&!article.querySelector('button button'),
      level:article.querySelector('.next-area-facility-title b')?.textContent,productionText:produce?.textContent,
      priceText:price.textContent,priceEnabled:!price.disabled,skew:getComputedStyle(price,'::before').transform,
      radius:getComputedStyle(price,'::before').borderRadius,buttonTransform:getComputedStyle(price).transform,
      output:__ui.game.gameNumSystem.evaluateSpotYields(id,__ui.game.state),
      quote:__ui.game.spot.getPaymentOptions(id,level?'upgrade':'unlock'),
      selected:head.getAttribute('aria-pressed'),levelValue:level};
  })()`);
  function assertFacility(row){
    assert.ok(row.article.height>=95&&Math.abs(row.art.width-56)<1&&Math.abs(row.art.height-49)<1,'facility row/art geometry');
    assert.ok(row.separate&&row.actions.y>=row.head.bottom-1&&row.priceRect.y>=row.actions.y-1,'purchase and title are not independent ordered regions');
    assert.equal(row.level,'Lv.'+row.levelValue,'displayed level does not match real facility');
    assert.ok(Math.abs(Number(row.skew.split(',')[2])+Math.tan(7*Math.PI/180))<.001,'facility purchase face is not right-skewed 7 degrees');
    assert.ok(parseFloat(row.radius)>0&&row.buttonTransform==='none','price content is skewed or has no rounded face');
    const quote=row.quote.find(q=>q.status==='available'||q.status==='insufficient');
    assert.ok(quote,'formal payment quote unavailable');
    for(const cost of quote.costs)assert.ok(row.priceText.includes(String(cost.required)),'missing real quote: '+JSON.stringify(cost));
    const output=row.output['base:resource:credit'];
    assert.ok(output>0&&row.productionText?.includes(String(output))&&row.productionText.includes('/t'),'displayed continuous output disagrees with real production');
  }
  if((await state()).level===0){
    await clickVisible(purchase);
    await wait(()=>evaluate('__ui.game.state.spotLevels['+JSON.stringify(printer)+']===1'),'right-side free printer unlock did not commit');
    await expect('game','next','next',main);
  }
  assert.equal((await state()).level,1,'expected real basic printer at Lv.1');
  const rowBefore=await facilityEvidence();assertFacility(rowBefore);
  assert.equal(rowBefore.selected,'false');
  await screenshot('area-03b-facility-row-lv1',{...await state(),rowBefore});
  // Wait for the actual engine quote/visible button, not an invented balance.
  await wait(()=>visible(purchase),'real production did not reach the next upgrade price',30000);
  await clickVisible(purchase);
  await wait(()=>evaluate('__ui.game.state.spotLevels['+JSON.stringify(printer)+']===2'),'right-side printer upgrade did not commit');
  const afterUpgrade=await expect('game','next','next',main);
  const rowAfter=await facilityEvidence();assertFacility(rowAfter);
  assert.equal(rowAfter.selected,'false','buying implicitly selects the facility');
  assert.ok(!await visible('[data-next-spot-back]'),'buying implicitly opened area detail');
  assert.notDeepEqual(rowAfter.output,rowBefore.output,'real upgrade did not change production projection');
  await screenshot('area-03c-facility-row-lv2',{...afterUpgrade,rowBefore,rowAfter});
  await clickVisible(service);
  // Since 0836 this same player action navigates to a real Next page; only
  // Legacy uses a modal. Never accept either renderer as a fallback here.
  await wait(async()=>{const s=await state();return s.route.kind==='gacha'&&s.renderer==='next'&&s.preference==='next'&&s.area===main;},'Next did not open recruitment in the same area');
  await wait(()=>visible('[data-next-gacha-page] [data-next-gacha-leave]'),'recruitment page has no return action');
  assert.equal(await visible('.app-modal[data-modal-template="spot-gacha"]'),false,'Next opened the Legacy recruitment modal');
  await screenshot('area-03d-facility-row-service',await state());
  await clickVisible('[data-next-gacha-leave]');
  await expect('game','next','next',main);
  assert.equal((await facilityEvidence()).selected,'false','service implicitly focused its facility');

  await clickVisible(areaButton(main));
  await expect('area','next','next',main);
  const toolbar=await evaluate(`(()=>{const rect=s=>document.querySelector(s)?.getBoundingClientRect().toJSON();
    return {contacts:rect('[data-workspace-navigation=contacts]'),back:rect('[data-area-workspace-leave]'),map:rect('[data-next-area-center] [data-area-map-open]'),column:rect('[data-next-area-center]'),mast:rect('.next-area-mast'),
      skew:getComputedStyle(document.querySelector('[data-area-workspace-leave]'),'::before').transform};})()`);
  assert.ok(Math.abs(toolbar.back.top-toolbar.contacts.top)<1&&Math.abs(toolbar.map.top-toolbar.contacts.top)<1,'Area mast actions do not align with contacts');
  assert.ok(Math.abs(toolbar.back.height-toolbar.contacts.height)<1&&Math.abs(toolbar.map.height-toolbar.contacts.height)<1,'Area mast actions have different height');
  // Mast is inside the scrolling center column, whose scrollbar can occupy real width.
  const leftInset=toolbar.back.left-toolbar.mast.left,rightInset=toolbar.mast.right-toolbar.map.right;
  assert.ok(Math.abs(leftInset-10)<1&&Math.abs(rightInset-10)<1&&Math.abs(leftInset-rightInset)<1,'Area mast actions are not paired at opposite mast corners: '+JSON.stringify({leftInset,rightInset,toolbar}));
  assert.ok(Math.abs(Number(toolbar.skew.split(',')[2])+Math.tan(7*Math.PI/180))<.001,'Area mast button is not right-slanted 7 degrees');
  await screenshot('area-04-detail',{...await state(),toolbar});
  // Names focus, never purchase. Test actual purchase separately.
  const old=await state();
  await focus(printer);
  await wait(()=>visible('[data-next-spot-back]'),'facility focus did not expand the area detail');
  const viewed=await expect('area','next','next',main);
  assert.ok(await visible('.next-area-spot-detail[data-next-detail-id='+JSON.stringify(printer)+']'),'wrong facility detail');
  assert.equal(viewed.level,old.level,'opening a facility implicitly bought it');
  await screenshot('area-05-facility-focus',viewed);
  assert.equal(viewed.level,2,'facility focus changed purchased level');
  await clickVisible('[data-next-spot-back]');
  await expect('area','next','next',main);
  assert.ok(!await visible('[data-next-spot-back]'),'one back did not clear facility focus');
  await focus(terminal);
  await wait(()=>visible('[data-next-spot-back]'),'second facility focus unavailable');
  await screenshot('area-08-focus-second',await state());
  await clickVisible('[data-next-spot-back]');
  await clickVisible('[data-area-workspace-leave]');
  await expect('game','next','next',main);
  // A right-side spot in chat enters Area and focuses directly.
  await focus(printer);
  await wait(()=>visible('[data-next-spot-back]'),'chat facility cannot directly open detail');
  await expect('area','next','next',main);
  await screenshot('area-09-chat-direct-focus',await state());
  await clickVisible('[data-next-spot-back]');
  await clickVisible('[data-area-workspace-leave]');
  await expect('game','next','next',main);

  await clickVisible('[data-workspace-navigation=contacts]');
  await expect('contacts','next','next',main);
  await screenshot('area-10-contacts-next',await state());
  await clickVisible('[data-contacts-workspace-leave]');
  await expect('game','next','next',main);

  await clickVisible(areaButton(main));
  await expect('area','next','next',main);
  const map='[data-area-map-open='+JSON.stringify(main)+']';
  await clickVisible(map);
  await expect('area-map','next','next',main);
  await screenshot('area-11-real-map',await state());
  await clickVisible('[data-area-map-action=close]');
  await wait(async()=>{const s=await state();return s.renderer==='next'&&s.area===main&&s.route.kind!=='area-map';},'closing map did not restore source');
  await screenshot('area-12-map-return',await state());
  if((await state()).route.kind==='game')await clickVisible(areaButton(main));
  await clickVisible(map);
  await expect('area-map','next','next',main);
  await clickVisible('[data-area-map-node=schale_library] .area-map-node__point');
  await clickVisible('[data-area-map-action=travel][data-area-map-travel-node=schale_library]');
  await wait(async()=>{const s=await state();return s.renderer==='next'&&s.area===library&&s.route.kind!=='area-map';},'map travel to library did not commit');
  await screenshot('area-13-library-travel',await state());
  await finishStory();
  const libRoute=(await state()).route.kind;
  if(libRoute==='area')await clickVisible('[data-area-workspace-leave]');
  await expect('game','next','next',library);
  await clickVisible('[data-area='+JSON.stringify(main)+']');
  await expect('game','next','next',main);
  await screenshot('area-14-rail-travel-main',await state());
  await prefer('legacy');
  await screenshot('area-15-legacy-chat',await expect('game','legacy','legacy',main));
  await prefer('next');
  await screenshot('area-16-next-restored',await expect('game','next','next',main));
  const beforePaint=await evaluate("window.__areaThemeRoot=document.querySelector('[data-next-page-root]');window.__areaThemeRoot.style.getPropertyValue('--game-primary')");
  await openTheme();
  await clickVisible('.theme-lab [data-recipe-open]');
  await clickVisible('.theme-lab [data-live-preview]');
  await clickVisible('.theme-lab [data-palette]');
  async function key(key,code){for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});}
  await key('Home',36);await key('ArrowDown',40);await key('ArrowDown',40);await key('Enter',13);
  await wait(()=>evaluate("document.querySelector('.theme-lab [data-palette]')?.value==='yellow'"),'area palette did not select yellow');
  await wait(()=>evaluate('document.querySelector("[data-next-page-root]").style.getPropertyValue("--game-primary")!=='+JSON.stringify(beforePaint)),'area palette did not repaint');
  assert.equal(await evaluate('window.__areaThemeRoot===document.querySelector("[data-next-page-root]")'),true,'theme preview replaced the area shell');
  await screenshot('area-16b-live-palette',await expect('game','next','next',main));
  await clickVisible('.theme-lab [data-close]');
  await wait(()=>evaluate('document.querySelector("[data-next-page-root]").style.getPropertyValue("--game-primary")==='+JSON.stringify(beforePaint)),'area palette preview did not restore');

}
