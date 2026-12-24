import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function runGameShopProof(api){
 const {send,evaluate,wait,clickVisible}=api,q=JSON.stringify,stage=process.env.ARONA_SHOP_STAGE??'after';assert.match(stage,/^[a-z0-9-]+$/);
 const prefix='.test-artifacts/game-shop-'+stage,evidence=[],browser=await send('Browser.getVersion'),viewport={width:1418,height:902,deviceScaleFactor:1,mobile:false};
 await send('Emulation.setDeviceMetricsOverride',viewport);
 const init='base:init:theme_showcase',area='base:area:theme_showcase',spot='base:spot:theme_showcase_b',shop='base:shop:abydos-cafe',a='base:spot:theme_showcase_a',drink='base:item:energy_drink',premium='base:item:premium_drink';
 const available=s=>evaluate('Array.from(document.querySelectorAll('+q(s)+')).some(n=>!n.matches(":disabled,[aria-disabled=true]")&&n.checkVisibility()&&n.getBoundingClientRect().width>0)');
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'),clean=()=>wait(()=>evaluate('!document.documentElement.dataset.nextPlayTransition&&!document.querySelector("[data-next-motion-active]")'),'native cleanup',4000);
 const state=()=>evaluate(`(()=>{const q=s=>document.querySelector(s),game=__ui.game,v=game.getView(),w=__ui.panelState.workspace,r=q('[data-next-shop-page]');return{route:__ui.workspaceLocation().route,renderer:q('#app')?.dataset.gamePageRenderer,preference:q('#app')?.dataset.gamePagePreference,init:game.state.activeInit,area:v.currentAreaId,frames:game.state.totalFrames,blocked:game.story.isBlockingMovement(),mode:game.story.getSendState().mode,credit:v.resources['base:resource:credit']??0,drink:v.inventory[${q(drink)}]??0,premium:v.inventory[${q(premium)}]??0,spot:v.spotLevels[${q(spot)}]??0,other:v.spotLevels[${q(a)}]??0,focus:__ui.workspaceLocation().nextAreaSpotId,workspace:w?.type==='shop'?{spot:w.spotId,shop:w.shopId,lines:w.session.lines(),revision:w.session.revision,shown:w.displayedOffer??null}:null,receipt:game.getRecentCommerce().find(e=>e.display.kind==='shop.checkout')??null,stock:['energy-drink','premium-drink'].map(id=>game.shopService.availability(${q(shop)},${q(spot)},id)),root:!!r,rootCount:document.querySelectorAll('[data-next-page-root]').length,tiles:[...document.querySelectorAll('[data-next-shop-select]')].map(e=>({id:e.dataset.nextShopSelect,disabled:e.disabled})),detail:q('[data-next-shop-detail]')?.innerText??null,checkout:!!q('[data-next-shop-checkout]:not([disabled])'),rects:r&&[...r.querySelectorAll('.next-area-column')].map(e=>e.getBoundingClientRect().toJSON())}})()`);
 const expect=async(kind,mode='next')=>wait(async()=>{const s=await state();return s.route.kind===kind&&s.renderer===mode&&(kind!=='shop'||mode!=='next'||s.root)&&s},'actual '+kind+'/'+mode,12000);
 async function snap(name){await clean();await settle();const s=await state(),file=prefix+'-'+name+'.png';await writeFile(file,Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64'),{flag:'wx'});evidence.push({name,file,...s});console.log('SHOP',name,JSON.stringify({route:s.route,area:s.area,credit:s.credit,drink:s.drink,premium:s.premium,workspace:s.workspace?.lines,revision:s.workspace?.revision,focus:s.focus,checkout:s.checkout,receipt:s.receipt?.operationId}));return s}
 async function prefer(mode){if(!await available('[data-theme-lab]'))await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline='+mode+']');await clickVisible('.theme-lab [data-close]');await clean()}
 async function enter(target){
   const node='[data-init-select='+q(target)+']',buy='[data-init-purchase='+q(target)+']',open='[data-init='+q(target)+']:not([data-init-confirm])';
   await wait(()=>available(node),'real world node '+target);await clean();await evaluate('document.querySelector('+q(node)+').focus()');
   for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
   try {await wait(async()=>await available(buy)||await available(open),'purchase or open '+target,4500);}
   catch(err){console.log('actual-world-detail',await evaluate("document.querySelector('[data-selector-detail]')?.innerText"),await evaluate("document.body.innerText.slice(-900)"));throw err;}
   if(await available(buy))await clickVisible(buy);
   await clickVisible(open);await clean();await clickVisible('[data-init='+q(target)+'][data-init-confirm]');
   await wait(async()=> (await state()).init===target,'real world enter');await clean()
 }
 await enterOffice(api);await prefer('next');for(let i=0;i<120;i++){const s=await state();if(!s.blocked&&await available('[data-area-workspace-open]'))break;for(const c of ['[data-story-choice]:not([disabled])','[data-send]:not([disabled])']){if(!await available(c))continue;if(c.includes('data-send')&&s.mode==='idle')break;await clickVisible(c);break;}await new Promise(r=>setTimeout(r,250))}
 await clickVisible('[data-topbar-action=world-lines]');await clean();
 // Parking is a command on an open world's overview, not a toolbar action on the entire graph.
 if (!await available('[data-park-current-init]')) {
   const office='base:init:schale_office', node='[data-init-select='+q(office)+']';
   await wait(()=>available(node),'active Office graph node');
   await evaluate('document.querySelector('+q(node)+').focus()');
   for (const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
   const open='[data-init='+q(office)+']:not([data-init-confirm])';
   await wait(()=>available(open),'active Office details');
   await clickVisible(open);await clean();
 }
 await wait(()=>available('[data-park-current-init]'),'live office park action');await clickVisible('[data-park-current-init]');await wait(async()=> !(await state()).init,'real park office');await clean();
 if(await available('[data-selector-init-overview-back]'))await clickVisible('[data-selector-init-overview-back]');await enter(init);assert.equal((await state()).area,area);
 for(const id of [a,spot]){if((await evaluate('__ui.game.getView().spotLevels['+q(id)+']??0'))<1){await clickVisible('[data-next-area-right] [data-upgrade='+q(id)+']');await wait(()=>evaluate('(__ui.game.getView().spotLevels['+q(id)+']??0)>0'),'real free facility')}}
 await clickVisible('[data-area-workspace-open]');await expect('area');await clean();await clickVisible('[data-next-area-right] [data-next-spot-focus='+q(spot)+']');await wait(async()=> (await state()).focus===spot,'real focused shop spot');await clean();
 // The showcase starts at zero local credit. Both free facilities produce one credit/tick.
 // Wait for genuine production rather than inject funds; during this wait take the real shop in its unfunded state.
 await clickVisible('[data-next-area-right] [data-open-spot-shop='+q(spot)+']');await expect('shop');
 if(stage!=='return-only'){await wait(()=>evaluate('document.getAnimations().some(a=>a.animationName==="next-play-root-reveal")'),'native shop wave',3000);
 const motion=await evaluate(`(()=>{const a=document.getAnimations().filter(a=>a.animationName?.startsWith('next-play-'));window.__shopMotion=a;a.forEach(x=>{x.pause();x.currentTime=250});return{root:a.filter(x=>x.animationName==='next-play-root-reveal').length,old:a.filter(x=>x.animationName==='next-play-piece-out').length,new:a.filter(x=>x.animationName==='next-play-piece-in').length}})()`);assert.equal(motion.root,1);
 const midfile=prefix+'-00-wave.png';await writeFile(midfile,Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64'),{flag:'wx'});evidence.push({name:'native-shop-wave',file:midfile,motion});await evaluate('window.__shopMotion.forEach(a=>a.play())');}await clean();
 const first=await snap('01-shop');assert.equal(first.workspace.shop,shop);assert.equal(first.workspace.spot,spot);assert.equal(first.rects.length,3);assert.equal(first.rootCount,1);
 if(stage==='return-only'){
   await clickVisible('[data-next-shop-select="energy-drink"]');await wait(()=>available('[data-next-shop-add]'),'ordinary product detail');await clickVisible('[data-next-shop-add]');await wait(async()=> (await state()).workspace.lines.some(x=>x.entryId==='energy-drink'&&x.quantity===1),'real basket line');const preview=await snap('06-added-item');assert.equal(preview.workspace.lines.length,1);
   await clickVisible('[data-next-game-hud] [data-next-shop-leave]');await expect('area');const back=await snap('07-source-return');assert.equal(back.area,area);assert.equal(back.focus,spot);await clickVisible('[data-next-area-right] [data-open-spot-shop='+q(spot)+']');await expect('shop');const again=await snap('08-reopen');assert.equal(again.workspace.lines.length,0);assert.equal(again.workspace.shop,shop);assert.equal(again.workspace.spot,spot);
   assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');await writeFile(prefix+'.json',JSON.stringify({stage,browser,viewport,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),method:'real Base Theme Showcase source closure and reopening; prior after stage verified real checkout',evidence,verdict:{returnedFocus:back.focus,reopened:again.workspace.shop,cart:again.workspace.lines.length}},null,2),{flag:'wx'});return;
 }
 const tile=id=>'[data-next-shop-select='+q(id)+']';await clickVisible(tile('energy-drink'));await wait(()=>available('[data-next-shop-add]'),'energy detail action');const detail=await snap('02-energy-detail');assert.equal(detail.workspace.lines.length,0,'select must not add implicitly');await clickVisible('[data-next-shop-add]');await wait(async()=> (await state()).workspace.lines.some(x=>x.entryId==='energy-drink'&&x.quantity===1),'real basket add');
 // Natural income lets both the normal and premium line eventually become purchasable.
 await wait(async()=>{const s=await state();return s.credit>=105&&s},'natural showcase funding for premium and ordinary goods',110000);
 await clickVisible(tile('premium-drink'));await wait(()=>available('[data-next-shop-add]'),'premium product now purchasable',8000);await clickVisible('[data-next-shop-add]');await wait(async()=> (await state()).workspace.lines.length===2,'two real lines');
 await clickVisible('[data-next-shop-basket]');await wait(()=>available('[data-next-shop-checkout]'),'actual displayed whole-basket quote',8000);const basket=await snap('03-two-line-basket');assert.ok(basket.workspace.shown,'actual quote missing');assert.equal(basket.workspace.lines.find(x=>x.entryId==='energy-drink').quantity,1);assert.equal(basket.workspace.lines.find(x=>x.entryId==='premium-drink').quantity,1);
 await clickVisible('[data-next-shop-checkout]');const checked=await wait(async()=>{const s=await state();return s.receipt?.operationId!==basket.receipt?.operationId&&s.receipt?.display.kind==='shop.checkout'&&s},'one actual checkout receipt',10000);
 const after=await snap('04-settled');assert.equal(after.receipt.operationId,checked.receipt.operationId);assert.equal(after.receipt.display.shopId,shop);assert.equal(after.receipt.display.spotId,spot);assert.equal(after.drink,basket.drink+1);assert.equal(after.premium,basket.premium+1);assert.equal(after.workspace.lines.length,0);
 const costs=after.receipt.display.ledger.find(x=>x.account.id==='base:resource:credit');assert.equal(Number(costs.charged.units)/10**costs.charged.scale,105,'actual engine debit');assert.equal(after.receipt.display.lines.length,2);assert.ok(after.receipt.display.lines.some(x=>x.entryId==='premium-drink'&&x.remaining===0));
 await prefer('legacy');await expect('shop','legacy');const old=await snap('05-legacy');assert.equal(old.receipt.operationId,after.receipt.operationId);await prefer('next');await expect('shop');const newAgain=await snap('06-next-restored');assert.equal(newAgain.receipt.operationId,after.receipt.operationId);
 await clickVisible('[data-next-game-hud] [data-next-shop-leave]');await expect('area');const back=await snap('07-source-return');assert.equal(back.area,area);assert.equal(back.focus,spot);await clickVisible('[data-next-area-right] [data-open-spot-shop='+q(spot)+']');await expect('shop');const again=await snap('08-reopen');assert.equal(again.workspace.lines.length,0);assert.equal(again.receipt.operationId,after.receipt.operationId);assert.equal(again.premium,after.premium);
 assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');await writeFile(prefix+'.json',JSON.stringify({stage,browser,viewport,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),method:'actual Base Theme Showcase real free spots; genuine local production, real UI quote/checkout, no scripted business mutation',evidence,verdict:{cost:105,receipt:after.receipt.operationId,drink:[basket.drink,after.drink],premium:[basket.premium,after.premium],lines:after.receipt.display.lines,returnedFocus:back.focus}},null,2),{flag:'wx'});
}
