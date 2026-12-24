import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function runGameFlowScrollProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_FLOW_SCROLL_STAGE??'before';assert.match(stage,/^[a-z0-9-]+$/);
  const base='.test-artifacts/game-flow-scroll-'+stage,evidence=[];
  const browser=await send('Browser.getVersion'),viewport={width:1280,height:620,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const available=s=>evaluate('(()=>{const n=document.querySelector('+JSON.stringify(s)+');if(!n||n.matches(":disabled,[aria-disabled=true]"))return false;const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=="hidden";})()');
  const state=()=>evaluate(`(()=>{
    const q=s=>document.querySelector(s),stream=q('.chat-stream'),r=stream?.getBoundingClientRect(),pane=q('.chat-pane'),send=q('[data-send]'),game=__ui.game;
    const first=stream&&[...stream.children].find(e=>e.getBoundingClientRect().bottom>r.top+1);
    return {route:__ui.workspaceLocation().route,owner:pane?.dataset.chatOwner,renderer:q('#app')?.dataset.gamePageRenderer,area:game.state.currentAreaId,frames:game.state.totalFrames,blocked:game.story.isBlockingMovement(),
      top:stream?.scrollTop??null,max:stream?stream.scrollHeight-stream.clientHeight:null,rect:r?.toJSON(),host:stream?.dataset.flowHostKey,stream:stream?.dataset.flowStreamKey,
      first:first?{index:[...stream.children].indexOf(first),text:first.innerText?.slice(0,80),offset:first.getBoundingClientRect().top-r.top}:null,
      sameHost:stream===window.__proofScrollHost,entries:stream?.children.length??0,send:send?.innerText??null,sendMode:game.story.getSendState().mode};
  })()`);
  const capture=async name=>{
    await settle();const s=await state(),image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}),file=base+'-'+name+'.png';
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});evidence.push({name,file,...s});
    console.log('FLOW',name,JSON.stringify({route:s.route.kind,top:s.top,max:s.max,host:s.host,stream:s.stream,first:s.first,sameHost:s.sameHost,entries:s.entries,sendMode:s.sendMode}));return s;
  };
  const moveUp=async()=>{const s=await state();assert.ok(s.max>80,'insufficient real history');const goal=Math.max(20,Math.floor(s.max*.45)),delta=goal-s.top;
    await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:s.rect.x+s.rect.width/2,y:s.rect.y+s.rect.height/2,deltaX:0,deltaY:delta});await new Promise(r=>setTimeout(r,200));await settle();
    const a=await state();assert.ok(a.top>0&&a.top<a.max-10,'did not reach actual middle via wheel');return a;};
  await enterOffice(api);await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  for(let i=0;i<120;i++){
    const st=await state();if(!st.blocked&&await available('[data-area-workspace-open]')&&st.max>80)break;
    for(const sel of ['[data-story-choice]:not([disabled])','[data-send]:not([disabled])']){
      if(!await available(sel))continue;if(sel.includes('data-send')&&st.sendMode==='idle')break;
      await clickVisible(sel);break;
    }
    await new Promise(r=>setTimeout(r,250));
  }
  const start=await state();assert.ok(start.max>80,'no real overflowing office history');assert.ok(!start.blocked,'actual Area route is gated');
  if(stage.startsWith('cold-')){
    await capture('01-before-save');
    await clickVisible('[data-next-hud-menu-toggle]');await clickVisible('[data-next-game-hud] [data-service=saves]');
    const prev=await api.readSave();await clickVisible('#save-game');
    const checkpoint=await wait(async()=>{const row=await api.readSave();return row.save>prev.save&&row.active===prev.active&&row},'real save checkpoint not committed',15000);
    await clickVisible('[data-service=game]');await wait(async()=> (await state()).route.kind==='game','return from actual saves');
    const saved=await capture('02-saved-return');
    const previous=await evaluate('performance.timeOrigin');await send('Page.reload',{ignoreCache:true});await api.ready(previous);await send('Emulation.setDeviceMetricsOverride',viewport);
    await wait(async()=>{const s=await state();return s.route.kind==='game'&&s.renderer==='next'&&s.max>80},'restored real long history',15000);
    const cold=await capture('03-cold-reload');
    const verdict={savedAtBottom:saved.max-saved.top<=4,restoredAtBottom:cold.max-cold.top<=4,restoredTop:cold.top,restoredMax:cold.max};
    await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'native real Base tutorial creates history; normal Saves service writes same disposable profile, Page.reload starts fresh flow state',checkpoint,verdict,evidence},null,2),{flag:'wx'});
    console.log('FLOW COLD SUMMARY',JSON.stringify(verdict));
    if(stage.endsWith('after'))assert.ok(verdict.savedAtBottom&&verdict.restoredAtBottom,'restored history must open at the latest message');
    return;
  }
  await evaluate('window.__proofScrollHost=document.querySelector(".chat-stream")');await capture('01-real-history');
  await moveUp();const mid=await capture('02-wheel-middle');
  await wait(async()=> (await state()).frames>mid.frames,'natural game tick',9000);const tick=await capture('03-tick');
  // Same conversation: right tab toggles and changes current presentation but
  // not actual chat owner. Observe any host reset or scroll jump.
  await clickVisible('[data-next-area-right-tab=enh]');const tab=await capture('04-same-conversation-tab');
  await clickVisible('[data-next-area-right-tab=spot]');
  if(Math.abs((await state()).top-mid.top)>2)await moveUp();const beforeArea=await capture('05-before-area');
  await clickVisible('[data-area-workspace-open]');await wait(async()=> (await state()).route.kind==='area','actual area open');
  await clickVisible('[data-area-workspace-leave]');await wait(async()=> (await state()).route.kind==='game','actual area return');
  const returned=await capture('06-area-return');
  const verdict={sameOwnerTick:Math.abs(tick.top-mid.top)<=2,sameOwnerTab:Math.abs(tab.top-tick.top)<=2,areaReturn:Math.abs(returned.top-beforeArea.top)<=2,initialAtBottom:start.max-start.top<=4};
  // One ordinary current-world exit into the contacts workspace (can be empty),
  // then restore area chat, without any data or ownership injection.
  if(Math.abs(returned.top-beforeArea.top)>2)await moveUp();const beforeContact=await capture('07-before-contacts');
  await clickVisible('[data-workspace-navigation=contacts]');await wait(async()=> (await state()).route.kind==='contacts','actual contacts');
  await clickVisible('[data-contacts-workspace-leave]');await wait(async()=> (await state()).route.kind==='game','actual contacts return');
  const back=await capture('08-contact-return');verdict.contactReturn=Math.abs(back.top-beforeContact.top)<=2;
  assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
  await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'actual Base native player actions in 1280x620 viewport to produce genuine chat overflow; natural ticks and real wheel, no synthetic history or data',verdict,evidence},null,2),{flag:'wx'});
  console.log('FLOW SUMMARY',JSON.stringify(verdict));
  if(stage.endsWith('after'))assert.ok(Object.values(verdict).every(Boolean),'live reading position or bottom following regressed');
}