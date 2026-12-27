import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function runGameContactsProof(api){
  const {send,evaluate,wait,clickVisible}=api,stage=process.env.ARONA_CONTACTS_STAGE??'final';
  assert.match(stage,/^[a-z0-9-]+$/);
  const base='.test-artifacts/game-contacts-'+stage,evidence=[],actions=[];
  const browser=await send('Browser.getVersion'),viewport={width:1418,height:902,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const main='base:area:schale_main',printer='base:spot:credit_printer',recruit='base:spot:abydos_student_recruitment',variants=["base:variant:hoshino","base:variant:serika","base:variant:shiroko"];
  const nav='[data-workspace-navigation=contacts]',leave='[data-contacts-workspace-leave]',contact=id=>'[data-select-variant="'+id+'"]';
  const available=s=>evaluate('(()=>{const n=document.querySelector('+JSON.stringify(s)+');if(!n||n.matches(":disabled,[aria-disabled=true]"))return false;const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=="hidden";})()');
  const state=()=>evaluate(`(()=>{
    const q=s=>document.querySelector(s),app=q('#app'),root=q('[data-next-page-root]'),pane=q('.chat-pane'),stream=q('.chat-stream'),owner=__ui.panelState.conversationVariantId??null,selected=__ui.panelState.selectedVariantId??null,
      view=__ui.game.getView(),chats=__ui.panelState.studentChats;
    const ids=${JSON.stringify(variants)};
    return {renderer:app?.dataset.gamePageRenderer,preference:app?.dataset.gamePagePreference,route:__ui.workspaceLocation().route,area:view.currentAreaId,
      spotFocus:__ui.panelState.nextAreaSpotId??null,rightTab:__ui.panelState.rightTab,selected,owner,paneOwner:pane?.dataset.chatOwner??null,sendCount:document.querySelectorAll('.chat-pane .send-button').length,actionableSendCount:document.querySelectorAll('[data-send]').length,
      sendLabel:q('[data-send]')?.innerText??null,sendDisabled:q('[data-send]')?.disabled??null,sendState:__ui.game.story.getSendState(owner??undefined),
      owned:Object.fromEntries(ids.map(id=>[id,__ui.game.rosterSystem.isOwned(__ui.game.state,id)])),
      unread:Object.fromEntries(ids.map(id=>[id,{ready:__ui.game.story.readyStepCount(id),ui:__ui.panelState.getUnread(id)}])),
      histories:Object.fromEntries(ids.map(id=>[id,(chats[id]??[]).map(c=>({kind:c.kind,text:c.text??null}))])),
      rows:[...document.querySelectorAll('[data-select-variant]')].map(n=>({id:n.dataset.selectVariant,text:n.innerText,active:n.getAttribute('aria-pressed')??n.getAttribute('aria-current')??n.getAttribute('aria-selected')??String(n.classList.contains('is-selected')||n.classList.contains('active')),badge:n.querySelector('.contact-unread,[data-contact-unread],[data-next-contact-unread]')?.textContent??null})),
      paneText:pane?.innerText??null,streamScroll:stream?{top:stream.scrollTop,h:stream.clientHeight,sh:stream.scrollHeight}:null,
      rightText:q('[data-next-contact-summary],[data-next-contacts-right],[data-next-area-right],.contacts-workspace__right')?.innerText??null,
      rightOwners:[...document.querySelectorAll('[data-character-owner],[data-next-contact-owner],[data-next-visual-owner-kind=variant]')].map(n=>n.dataset.characterOwner??n.dataset.nextContactOwner??n.dataset.nextVisualOwnerId),
      columns:[...root?.querySelectorAll('.next-area-column,.next-contacts-column')??[]].map(n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}}),
      scroll:q('[data-next-area-detail-scroll]')?.scrollTop??null,blocked:__ui.game.story.isBlockingMovement(),
      retained:window.__contactProofNodes?.map((n,i)=>n===q(['[data-next-page-root]','[data-next-game-hud]','[data-next-contacts-left],[data-next-area-left]','[data-next-contacts-center],[data-next-area-center]','[data-next-contacts-right],[data-next-area-right]'][i]))};
  })()`);
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const expect=async(kind,renderer='next')=>wait(async()=>{const s=await state();return s.route.kind===kind&&s.renderer===renderer&&s.area===main&&s},'expected '+kind+'/'+renderer,10000);
  async function capture(name){
    await wait(()=>evaluate('!document.querySelector(\'[data-next-motion-overlay],[data-next-motion-active]\')'),'stable visual evidence',2000);await settle();const s=await state(),file=base+'-'+name+'.png',image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});evidence.push({name,file,...s});
    console.log('CONTACTS',name,JSON.stringify({route:s.route.kind,renderer:s.renderer,owner:s.owner,pane:s.paneOwner,selected:s.selected,ready:s.unread,rows:s.rows,focus:s.spotFocus,tab:s.rightTab,blocked:s.blocked,retained:s.retained,sendState:s.sendState.mode}));return s;
  }
  const remember=()=>evaluate(`window.__contactProofNodes=['[data-next-page-root]','[data-next-game-hud]','[data-next-contacts-left],[data-next-area-left]','[data-next-contacts-center],[data-next-area-center]','[data-next-contacts-right],[data-next-area-right]'].map(s=>document.querySelector(s));true`);
  function ownership(s,id){assert.equal(s.owner,id);assert.equal(s.selected,id);assert.equal(s.paneOwner,id,'classic chat bound wrong owner');assert.equal(s.sendCount,1,'duplicate or missing classic send');if(s.sendState.mode==='kizuna'||s.sendState.mode==='choice'&&s.sendState.confirmed)assert.equal(s.actionableSendCount,0,'locked classic gate has active send');assert.equal(s.unread[id].ui,s.unread[id].ready);assert.equal(s.rows.filter(r=>r.id===id).length,1);}
  async function progress(owner,max=35){
    let n=0;
    for(let i=0;i<max;i++){
      const before=await state();if(before.owner!==owner)break;
      const active=before.sendState;
      if(owner&&await available('[data-story-gate-confirm]')){
        // The invitation's actual confirmation layer legitimately intercepts
        // the underlying card. Verify that visible real gate and cancel it
        // through its own control, leaving the interruptible story resumable.
        await capture('04b-shiroko-gate');
        await clickVisible('.story-gate-close[data-story-gate-cancel]');
        await wait(async()=>!await available('[data-story-gate-confirm]'),'gate did not cancel');
        actions.push({owner,button:'story-gate-cancel',before:active});break;
      }
      if(active.mode==='idle'&&!before.blocked){if(n||owner===null)break;}
      let button=null;
      for(const action of ['.chat-pane [data-story-choice]:not([disabled])','.chat-pane [data-story-card-token]:not([aria-disabled=true])','.chat-pane [data-send]:not([disabled])']){
        if(!await available(action))continue;
        if(!await evaluate('(()=>{const e=document.querySelector('+JSON.stringify(action)+');if(!e)return false;e.scrollIntoView({block:"nearest",inline:"nearest"});const r=e.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!target&&(target===e||e.contains(target))})()'))continue;
        // Never fabricate a selection or advance an automatic checkpoint.
        if(action.includes('data-send')&&active.mode==='choice')continue;
        button=action;break;
      }
      if(button){await clickVisible(button);n++;actions.push({owner,button,before:active});}
      await new Promise(r=>setTimeout(r,250));
      if(owner===null&&!(await state()).blocked&&await available('[data-area-workspace-open]'))break;
    }
    return n;
  }
  await enterOffice(api);
  await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  await expect('game');await progress(null,100);
  await clickVisible(nav);await expect('contacts');const empty=await capture('01-empty');
  assert.ok(!empty.selected&&!empty.owner&&!empty.paneOwner&&empty.rows.length===0&&empty.sendCount===0,'empty contacts leaked stale conversation');
  assert.ok(Object.values(empty.owned).every(x=>!x),'unexpected already-owned fixture participants');
  await clickVisible(leave);await expect('game');
  await clickVisible('[data-next-area-right] [data-upgrade="'+recruit+'"]');
  await wait(async()=>Object.values((await state()).owned).every(Boolean),'actual free facility did not recruit three students');
  await clickVisible('[data-area-workspace-open]');await expect('area');
  await clickVisible('.next-area-spot-gallery [data-next-spot-focus="'+printer+'"]');await wait(async()=> (await state()).spotFocus===printer,'facility focus');
  await clickVisible('[data-next-area-right-tab=enh]');await wait(async()=> (await state()).rightTab==='enh','source enhancement tab');
  const scroller=await evaluate('(()=>{const n=document.querySelector("[data-next-area-detail-scroll]");return{r:n.getBoundingClientRect().toJSON(),h:n.clientHeight,sh:n.scrollHeight}})()');
  if(scroller.sh>scroller.h+1){await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:scroller.r.x+scroller.r.width/2,y:scroller.r.y+scroller.r.height/2,deltaX:0,deltaY:100});await settle();}
  const source=await capture('02-area-source');
  await clickVisible(nav);await expect('contacts');await remember();
  const roster=await capture('03-roster');assert.deepEqual(roster.rows.map(r=>r.id).sort(),variants.slice().sort(),'real roster differs from actual awarded ids');
  await clickVisible(contact("base:variant:shiroko"));await wait(async()=> (await state()).owner==="base:variant:shiroko",'Shiroko select');
  const first=await capture('04-shiroko');ownership(first,"base:variant:shiroko");assert.ok(first.rightText?.includes('白子'),'right summary not selected student');
  const steps=await progress("base:variant:shiroko",35);assert.ok(steps>0,'real conversation provided no native action');
  let read=await state();ownership(read,"base:variant:shiroko");
  if(read.blocked){await progress("base:variant:shiroko",35);read=await state();}
  // Do not bypass a story gate; record if no legitimate target switch can be made.
  assert.ok(!read.blocked,'private story still blocks movement after real steps');
  assert.ok(read.histories.Shiroko.length>first.histories.Shiroko.length||read.sendState.mode!==first.sendState.mode,'actual conversation did not progress');
  await clickVisible(contact("base:variant:serika"));await wait(async()=> (await state()).owner==="base:variant:serika",'Serika select');
  const second=await capture('05-serika');ownership(second,"base:variant:serika");assert.ok(second.rightText?.includes('芹香'),'right summary stale');
  assert.deepEqual(second.histories.Shiroko,read.histories.Shiroko,'other owner history modified by switching');
  assert.equal(second.unread.Shiroko.ui,second.unread.Shiroko.ready);
  await clickVisible(contact("base:variant:shiroko"));await wait(async()=> (await state()).owner==="base:variant:shiroko",'return original student');
  const again=await state();ownership(again,"base:variant:shiroko");assert.ok(again.histories.Shiroko.length>=read.histories.Shiroko.length);
  const tool='[data-next-character-inspect]';
  await clickVisible(tool);await expect('character','legacy');await capture('06-character-tool');
  await clickVisible('[data-character-workspace-leave]');await expect('contacts');const restored=await capture('07-contact-restored');ownership(restored,"base:variant:shiroko");
  await clickVisible(leave);await expect('area');const returned=await capture('08-original-area-restored');
  assert.equal(returned.spotFocus,source.spotFocus,'source facility focus lost');assert.equal(returned.rightTab,source.rightTab,'source enhancement tab lost');
  if(scroller.sh>scroller.h+1)assert.ok(Math.abs(returned.scroll-source.scroll)<=2,'source scroll lost');
  await clickVisible('[data-next-area-right-tab=spot]');await clickVisible('[data-next-spot-back]');await wait(async()=> !(await state()).spotFocus,'actual gallery return');
  await clickVisible(nav);await expect('contacts');await clickVisible(leave);await expect('area');const areaReturn=await state();
  assert.equal(areaReturn.spotFocus,null);assert.equal(areaReturn.rightTab,'spot');evidence.push({name:'area-overview-roundtrip',...areaReturn});
  await clickVisible('[data-area-workspace-leave]');await expect('game');
  const end=await state();assert.equal(end.sendCount,1);assert.equal(end.paneOwner,'');assert.equal(end.owner,null);
  assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught browser exception');
  await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'real Base, no injected owned students or conversations; native pointer and ordinary engine gates/commands',evidence,actions,end},null,2),{flag:'wx'});
}