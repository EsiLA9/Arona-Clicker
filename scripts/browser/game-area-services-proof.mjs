import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function runGameAreaServicesProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_AREA_SERVICES_STAGE??'final';assert.match(stage,/^[a-z0-9-]+$/);
  const base='.test-artifacts/game-area-services-'+stage,evidence=[];
  const browser=await send('Browser.getVersion'),viewport={width:1418,height:902,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const main='base:area:schale_main',library='base:area:schale_library',printer='base:spot:credit_printer',enh='base:enhancement:credit_system';
  const tab=s=>'[data-next-area-right-tab="'+s+'"]',focus='[data-next-spot-focus="'+printer+'"]',open='[data-next-enhancement-open="'+enh+'"]',purchase='[data-purchase-enh="'+enh+'"]';
  const available=s=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e||e.matches(":disabled,[aria-disabled=true]"))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden";})()');
  const state=()=>evaluate(`(()=>{
    const q=s=>document.querySelector(s),app=q('#app'),root=q('[data-next-page-root]'),view=__ui.game.getView(),id=${JSON.stringify(enh)},pid=${JSON.stringify(printer)};
    const e=q(${JSON.stringify(purchase)}),o=q(${JSON.stringify(open)}),item=o?.closest('article')??o?.parentElement,detail=q('.next-area-enhancement-detail');
    const rect=n=>n?.getBoundingClientRect().toJSON();
    return {renderer:app?.dataset.gamePageRenderer,preference:app?.dataset.gamePagePreference,route:__ui.workspaceLocation().route,area:view.currentAreaId,
      focus:__ui.panelState.nextAreaSpotId??null,tab:__ui.panelState.rightTab,credit:view.resources['base:resource:credit']??0,frames:__ui.game.state.totalFrames,
      owned:view.unlockedEnhancements.includes(id),level:view.spotLevels[pid]??0,yield:__ui.game.gameNumSystem.evaluateSpotYields(pid,__ui.game.state)['base:resource:credit']??null,
      quote:__ui.game.registry.enhancements.get(id)?.price,purchase:e?{enabled:!e.disabled&&e.getAttribute('aria-disabled')!=='true',text:e.innerText}:null,
      enhancementText:(detail??item)?.innerText??null,detailText:q('.next-area-spot-detail')?.innerText??null,
      hover:q('.floating-tooltip.is-open')?.innerText??null,toast:[...document.querySelectorAll('.toast-message')].map(n=>n.innerText),
      graphics:[...document.querySelectorAll('[data-next-image-part]')].map(n=>({part:n.dataset.nextImagePart,entity:n.dataset.nextImageEntity,rect:rect(n)})),
      gallery:[...document.querySelectorAll('.next-area-spot-gallery [data-next-spot-focus]')].map(n=>({id:n.dataset.nextSpotFocus,rect:rect(n)})),
      right:[...document.querySelectorAll('[data-next-area-right] [data-next-spot-focus]')].map(n=>n.dataset.nextSpotFocus),
      scroll:q('[data-next-area-detail-scroll]')?.scrollTop??null,
      retained:window.__areaSvcNodes?.map((n,i)=>n===q(['[data-next-page-root]','[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]','.chat-stream'][i]))};
  })()`);
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const expect=async (kind,renderer='next',area)=>wait(async()=>{const s=await state();return s.route.kind===kind&&s.renderer===renderer&&(!area||s.area===area)&&s},'expected '+kind+'/'+renderer+'/'+area,10000);
  async function capture(name){
    await settle();const row=await state(),file=base+'-'+name+'.png',image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});evidence.push({name,file,...row});
    console.log('AREA-SVC',name,JSON.stringify({route:row.route.kind,renderer:row.renderer,area:row.area,tab:row.tab,focus:row.focus,credit:row.credit,owned:row.owned,purchase:row.purchase,enhancementText:row.enhancementText?.slice(0,250),retained:row.retained,gallery:row.gallery.length,scroll:row.scroll,hover:row.hover?.slice(0,100)}));return row;
  }
  const retain=()=>evaluate(`window.__areaSvcNodes=['[data-next-page-root]','[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]','.chat-stream'].map(s=>document.querySelector(s));true`);
  const shell=s=>assert.ok(s.retained.slice(0,5).every(Boolean),'retained Play shell replaced');
  await enterOffice(api);
  await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  await expect('game','next',main);
  for(let i=0;i<100;i++){
    if(await available('[data-area-workspace-open]')&&!await evaluate('__ui.game.story.isBlockingMovement()'))break;
    for(const action of ['[data-story-choice]:not([disabled])','[data-story-card-token]:not([aria-disabled=true])','[data-send]:not([disabled])']){
      if(!await available(action))continue;
      if(action.includes('data-send')&&await evaluate('document.querySelector("[data-send]")?.classList.contains("idle")'))break;
      await clickVisible(action);break;
    }
    await new Promise(r=>setTimeout(r,250));
  }
  await retain();
  await clickVisible(tab('enh'));await wait(async()=> (await state()).tab==='enh','Next enhancement tab');
  await expect('game','next',main);await clickVisible(open);
  const initial=await capture('01-enhancement-open');
  if(stage!=='first'){
    assert.match(initial.enhancementText??'',/全部设施.*产出.*×1\.5/,'actual affector multiplier not shown');
    assert.ok(!initial.enhancementText.includes('无效'),'valid sustained modifier presented as invalid');
    const selectedColors=await evaluate(`(()=>{const b=document.querySelector('[data-next-area-right-tab="enh"]'),r=b.getBoundingClientRect();return{point:{x:r.x+r.width/2,y:r.y+r.height/2},before:getComputedStyle(b).color,background:getComputedStyle(b,'::before').backgroundColor}})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...selectedColors.point});await new Promise(r=>setTimeout(r,160));
    selectedColors.hover=await evaluate(`(()=>{const b=document.querySelector('[data-next-area-right-tab="enh"]');return {color:getComputedStyle(b).color,background:getComputedStyle(b,'::before').backgroundColor,active:b.getAttribute('aria-selected')}})()`);
    assert.equal(selectedColors.hover.active,'true');assert.equal(selectedColors.hover.color,selectedColors.before,'hover changed selected ink');evidence.push({name:'selected-enh-hover',selectedColors});
    await capture('01b-selected-hover');
  }
  shell(initial);assert.equal(initial.retained[5],true,'switch to enhancement replaced actual chat stream');
  assert.ok(initial.enhancementText,'expandable enhancement detail missing');
  if(initial.credit<200){
    assert.equal(initial.purchase?.enabled,false,'unaffordable enhancement button enabled');
    assert.match(initial.enhancementText,/不足|还差|缺少|欠缺|未满足/,'no visible insufficiency reason');
    const before=await state();await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1});
    await capture('02-insufficient');assert.equal((await state()).owned,before.owned);
  }else{
    // Record actual absence of an insufficient case rather than manufacture it.
    throw Error('tutorial produced enough credit before actual insufficiency observation: '+initial.credit);
  }
  await wait(()=>available(purchase),'natural income did not reach real enhancement cost',45000);
  const before=await state();
  assert.equal(before.owned,false);assert.ok(before.credit>=200);
  await clickVisible(purchase);await wait(async()=> (await state()).owned,'actual enhancement purchase was not committed');
  const bought=await capture('03-purchase');shell(bought);assert.equal(bought.retained[5],true);
  assert.equal(bought.owned,true);assert.ok(bought.yield>before.yield,'actual global output multiplier missing');
  assert.ok(bought.toast.some(t=>t.includes('财政系统升级'))||bought.enhancementText?.includes('已获得')||bought.enhancementText?.includes('已拥有'),'no purchase feedback');
  evidence.push({name:'real-economy',before,after:bought});
  // Existing manager and global selector are intentional reachable service paths.
  await clickVisible('[data-open-enh-manager]');await wait(()=>available('.app-modal .modal-close'),'owned manager route');
  assert.ok(await available('[data-remove-enh="'+enh+'"]'),'owned enhancement missing from actual manager');
  await capture('04-owned-manager');await clickVisible('.app-modal .modal-close');
  await expect('game','next',main);assert.equal((await state()).tab,'enh');
  await clickVisible('[data-open-global-enh-select]');await wait(()=>available('[data-back-to-game]'),'global enhancement selector failed');
  await capture('05-global-selector');await clickVisible('[data-back-to-game]');await expect('game','next',main);
  await capture('06-global-return');await retain();
  if((await state()).tab==='enh')await clickVisible(tab('spot'));
  await clickVisible('[data-area-workspace-open]');await expect('area','next',main);
  const gallery=await capture('07-gallery');shell(gallery);
  assert.ok(gallery.gallery.length>=2&&gallery.gallery.some(r=>r.id===printer&&r.rect.height>=95),'large contextual gallery missing');
  const galleryFocus='.next-area-spot-gallery '+focus, rightFocus='[data-next-area-right] '+focus;
  // A small actual scroll is enough to test remembering if gallery overflows.
  const scroller='[data-next-area-detail-scroll]';
  const metrics=await evaluate('(()=>{const e=document.querySelector("'+scroller+'");return {h:e.clientHeight,sh:e.scrollHeight,r:e.getBoundingClientRect().toJSON()}})()');
  if(metrics.sh>metrics.h+1){await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:metrics.r.x+metrics.r.width/2,y:metrics.r.y+metrics.r.height/2,deltaX:0,deltaY:160});await settle();}
  // Capture actual scroll after the same nearest scroll alignment used by
  // native pointer helper; do not compare an anchor from before scrolling.
  await evaluate('document.querySelector('+JSON.stringify(galleryFocus)+').scrollIntoView({block:"nearest",inline:"nearest"})');
  const galleryScroll=(await state()).scroll;
  await clickVisible(galleryFocus);
  await wait(async()=> (await state()).focus===printer,'gallery focus');
  const detail=await capture('08-gallery-detail');shell(detail);assert.ok(detail.detailText?.includes('Lv.')||detail.detailText?.includes('等级'),'facility detail lacks real level');
  assert.match(detail.detailText??'',/产出|收益|生产/);
  if(stage!=='first'){
    assert.match(detail.detailText,/产出 9\.5 /,'detail summary does not match exact actual yield');
    const card=await evaluate('document.querySelector(\'[data-next-area-right] [data-next-spot-focus="base:spot:credit_printer"]\').closest("article").innerText');
    assert.match(card,/9\.5/,'right facility summary truncates precise yield');evidence.push({name:'exact-yield-summary',card,detail:detail.detailText,actual:detail.yield});
  }
  await clickVisible('[data-next-spot-back]');await wait(async()=> !(await state()).focus,'return gallery');
  const galleryBack=await capture('09-gallery-back');if(metrics.sh>metrics.h+1)assert.ok(Math.abs(galleryBack.scroll-galleryScroll)<=2,'gallery return lost scroll anchor');evidence.push({name:'gallery-scroll',before:galleryScroll,after:galleryBack.scroll,metrics});
  await clickVisible(rightFocus);await wait(async()=> (await state()).focus===printer,'right focus');const right=await capture('10-right-detail');shell(right);
  assert.ok(right.detailText?.includes('信用点制造机'),'right focus does not resolve same actual spot');
  // The enhancement right rail must change without removing current facility focus.
  await clickVisible(tab('enh'));await wait(async()=> (await state()).tab==='enh','enhancement inside area');
  const areaEnh=await capture('11-area-enhancement-retained');shell(areaEnh);assert.equal(areaEnh.focus,printer);assert.ok(areaEnh.detailText?.includes('信用点制造机'));
  await clickVisible(tab('spot'));
  await clickVisible('[data-next-spot-back]');await clickVisible('[data-area-workspace-leave]');await expect('game','next',main);
  const service='[data-next-area-right] [data-open-spot-gacha="'+printer+'"]';
  if(await available(service)){await clickVisible(service);await wait(()=>available('.app-modal[data-modal-template="spot-gacha"] .modal-close'),'actual spot service');await capture('12-existing-service');await clickVisible('.app-modal[data-modal-template="spot-gacha"] .modal-close');await expect('game','next',main);}
  await clickVisible('[data-area="'+library+'"]');await expect('game','next',library);const travel=await capture('13-travel-no-stale');
  assert.ok(!travel.focus&&!travel.right.includes(printer),'previous area facility leaked into target area');
  await clickVisible('[data-area-workspace-open]');await expect('area','next',library);const libraryGallery=await capture('14-library-gallery');assert.ok(libraryGallery.gallery.length&&!libraryGallery.gallery.some(r=>r.id===printer));
  assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
  await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'actual isolated /game with ordinary Base, native CDP pointer input and natural production; no save or game state edits',evidence},null,2),{flag:'wx'});
}