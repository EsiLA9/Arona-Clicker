import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function runGameRenderManagementProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_RENDER_MANAGEMENT_STAGE??'before';assert.match(stage,/^[a-z0-9-]+$/);
  const base='.test-artifacts/game-render-management-'+stage,evidence=[];
  const browser=await send('Browser.getVersion'),viewport={width:1280,height:620,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const available=s=>evaluate('(()=>{const n=document.querySelector('+JSON.stringify(s)+');if(!n||n.matches(":disabled,[aria-disabled=true]"))return false;const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=="hidden";})()');
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const state=()=>evaluate(`(()=>{
    const q=s=>document.querySelector(s),panel=__ui.panelState,view=__ui.game.getView(),root=q('[data-next-page-root]'),native=document.getAnimations().filter(a=>a.animationName?.startsWith('next-play-')),reveal=native.find(a=>a.animationName==='next-play-root-reveal');
    const scroll=e=>{if(!e)return null;const r=e.getBoundingClientRect(),first=[...e.children].find(n=>n.getBoundingClientRect().bottom>r.top+1);return{top:e.scrollTop,max:e.scrollHeight-e.clientHeight,key:e.dataset.uiScrollKey??e.dataset.flowHostKey??null,first:first?.innerText?.slice(0,70),offset:first?first.getBoundingClientRect().top-r.top:null,rect:r.toJSON()}};
    const g=q('.chat-stream'),right=q('[data-next-area-right-scroll]'),detail=q('[data-next-area-detail-scroll]'),roster=q('[data-next-contacts-roster]');
    return {route:__ui.workspaceLocation().route,renderer:q('#app')?.dataset.gamePageRenderer,area:view.currentAreaId,frames:__ui.game.state.totalFrames,blocked:__ui.game.story.isBlockingMovement(),owner:panel.conversationVariantId??null,focus:panel.nextAreaSpotId??null,tab:panel.rightTab,
      globals:scroll(g),right:scroll(right),detail:scroll(detail),roster:scroll(roster),contacts:[...document.querySelectorAll('[data-select-variant]')].map(n=>n.dataset.selectVariant),
      motion:{active:root?.dataset.nextMotionActive??null,marker:document.documentElement.dataset.nextPlayTransition??null,style:!!q('[data-next-play-transition-style]'),manualOverlay:!!q('[data-next-motion-overlay]'),
        candidates:root?.querySelectorAll('[data-next-motion-piece]').length??0,named:[...root?.querySelectorAll('[style*="view-transition-name"]')??[]].filter(n=>n.style.getPropertyValue('view-transition-name').startsWith('next-play-')).length,
        oldPieces:native.filter(a=>a.animationName==='next-play-piece-out').length,newPieces:native.filter(a=>a.animationName==='next-play-piece-in').length,rootReveal:native.filter(a=>a.animationName==='next-play-root-reveal').length,
        clip:reveal?getComputedStyle(document.documentElement,'::view-transition-new(root)').clipPath:null,keyframes:reveal?.effect?.getKeyframes().map(k=>k.clipPath),animations:native.length},
      retained:window.__manageNodes?.map((n,i)=>n===q(['[data-next-page-root]','[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]'][i]))};
  })()`);
  const expect=async(kind,renderer='next')=>wait(async()=>{const s=await state();return s.route.kind===kind&&s.renderer===renderer&&s},'expected '+kind+'/'+renderer,10000);
  const finished=()=>wait(async()=>{const s=await state();return !s.motion.active&&!s.motion.marker&&!s.motion.named&&!s.motion.style&&!s.motion.manualOverlay&&!s.motion.animations},'motion cleanup',3000);
  async function capture(name,stable=true){
    if(stable)await finished();await settle();const s=await state(),file=base+'-'+name+'.png',image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});evidence.push({name,file,...s});console.log('MANAGEMENT',name,JSON.stringify({route:s.route.kind,renderer:s.renderer,tab:s.tab,owner:s.owner,focus:s.focus,chat:s.globals?.top,max:s.globals?.max,first:s.globals?.first,right:s.right?.top,rmax:s.right?.max,detail:s.detail?.top,dmax:s.detail?.max,motion:s.motion,retained:s.retained,contacts:s.contacts}));return s;
  }
  const remember=()=>evaluate(`window.__manageNodes=['[data-next-page-root]','[data-next-game-hud]','[data-next-area-left]','[data-next-area-center]','[data-next-area-right]'].map(s=>document.querySelector(s));true`);
  const wheel=async(part,goal)=>{
    const s=(await state())[part];assert.ok(s?.max>40,part+' lacks actual overflow');
    await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:s.rect.x+s.rect.width/2,y:s.rect.y+s.rect.height/2,deltaX:0,deltaY:Math.min(goal,s.max)-s.top});await new Promise(r=>setTimeout(r,220));await settle();return (await state())[part];
  };
  const menuRecords=async()=>{await clickVisible('[data-next-hud-menu-toggle]');await clickVisible('[data-next-game-hud] [data-service=records]');await expect('service');};
  const nav='[data-workspace-navigation=contacts]',leave='[data-contacts-workspace-leave]';
  await enterOffice(api);await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  for(let i=0;i<120;i++){
    const st=await state();if(!st.blocked&&await available('[data-area-workspace-open]')&&(st.globals?.max??0)>80)break;
    for(const sel of ['[data-story-choice]:not([disabled])','[data-send]:not([disabled])']){
      if(!await available(sel))continue;if(sel.includes('data-send')&&await evaluate('__ui.game.story.getSendState().mode==="idle"'))break;
      await clickVisible(sel);break;
    }
    await new Promise(r=>setTimeout(r,250));
  }
  await remember();await wheel('globals',205);const before=await capture('01-chat-reading');
  await menuRecords();await clickVisible('[data-service=game]');await expect('game');
  const restored=await capture('02-records-return');
  await remember();await clickVisible('[data-area-workspace-open]');await expect('area');
  // Separate right tab stores on actual long Base lists, with Records remount.
  await finished();
  const cardsBefore=await evaluate(`(()=>{const nodes=[...document.querySelectorAll('.next-area-spot-gallery [data-next-spot-focus],[data-next-area-right] [data-next-spot-focus]')];window.__managementCardNodes=nodes;return{frames:__ui.game.state.totalFrames,count:nodes.length}})()`);
  await wait(()=>evaluate('__ui.game.state.totalFrames>'+cardsBefore.frames),'real normal economy tick',9000);await settle();
  const cardIdentity=await evaluate(`(()=>{const nodes=[...document.querySelectorAll('.next-area-spot-gallery [data-next-spot-focus],[data-next-area-right] [data-next-spot-focus]')];return{count:nodes.length,retained:window.__managementCardNodes.filter((n,i)=>n===nodes[i]).length}})()`);
  evidence.push({name:'natural-tick-card-identity',before:cardsBefore,after:cardIdentity});
  const spot=await wheel('right',210);await clickVisible('[data-next-area-right-tab=enh]');const enh=await wheel('right',90);
  const source=await capture('03-enhancement-scroll');
  await clickVisible('[data-next-area-right-tab=spot]');const spotAgain=await capture('04-spots-scroll-restored');
  await clickVisible('[data-next-area-right-tab=enh]');const enhAgain=await capture('05-enhancement-restored');
  await menuRecords();await clickVisible('[data-service=game]');await expect('game');
  // Records' ordinary Back is explicitly game, not Area. It may restore game
  // rather than a source route; re-enter Area without inventing back semantics.
  await clickVisible('[data-area-workspace-open]');await expect('area');const afterReenter=await capture('06-area-reenter');
  // Direct legitimate gratis recruit from right facilities, no owned state injection.
  await clickVisible('[data-next-area-right-tab=spot]');
  const recruit='base:spot:abydos_student_recruitment';
  await clickVisible('[data-next-area-right] [data-upgrade="'+recruit+'"]');
  await wait(()=>evaluate("['Hoshino','Serika','Shiroko'].every(id=>__ui.game.rosterSystem.isOwned(__ui.game.state,id))"),'real recruit');
  await remember();
  const observeMotion=async(name,selector,kind)=>{
    await clickVisible(selector);await expect(kind);
    // Native source markers and independently animated pieces are different
    // units from the old copied-paint boxes. Use the same route/viewport, but
    // report the metric boundary. Pause only for a reproducible mid-frame.
    await wait(async()=>{const m=(await state()).motion;return m.active==='wave'&&m.rootReveal===1},'real native root wave',3000);
    await evaluate(`window.__managementAnimations=document.getAnimations().filter(a=>a.animationName?.startsWith('next-play-'));window.__managementAnimations.forEach(a=>{a.pause();a.currentTime=250})`);
    const mid=await capture(name+'-wave',false);
    assert.ok(mid.retained?.every(Boolean),'Play shell changed during wave');
    assert.equal(mid.motion.rootReveal,1);assert.ok(!mid.motion.manualOverlay&&mid.motion.oldPieces&&mid.motion.newPieces);
    await evaluate('window.__managementAnimations.forEach(a=>a.play())');
    await finished();return {mid,final:await state()};
  };
  const into=await observeMotion('07-area-contacts',nav,'contacts');await capture('08-contacts-settled');
  // Actual selective roster update: compare object identity of every row
  // before and after choosing a previously unselected student.
  await evaluate(`window.__rosterIdentity=[...document.querySelectorAll('[data-select-variant]')];window.__managementActions=[];document.addEventListener('click',e=>{if(e.isTrusted&&e.target.closest('[data-select-variant]'))window.__managementActions.push(e.target.closest('[data-select-variant]').dataset.selectVariant)},true)`);
  await clickVisible("[data-select-variant=\"base:variant:serika\"]");await wait(async()=> (await state()).owner==="base:variant:serika",'native student select');
  const selectionIdentity=await evaluate(`({rows:window.__rosterIdentity.map(n=>({id:n.dataset.selectVariant,retained:n===document.querySelector('[data-select-variant="'+n.dataset.selectVariant+'"]')})),actions:window.__managementActions})`);
  evidence.push({name:'roster-selection-identity',...selectionIdentity});
  // Empty private history intentionally avoids unnecessary story chain.
  await capture('09-student');await clickVisible('[data-next-character-inspect]');await expect('character','legacy');
  await clickVisible('[data-character-workspace-leave]');await expect('contacts');const characterReturn=await capture('10-character-return');
  await remember();const back=await observeMotion('11-contacts-area',leave,'area');await capture('12-area-settled');
  const cleared=m=>!m.marker&&!m.style&&!m.named&&!m.animations&&!m.manualOverlay;
  const waveSummary=result=>({candidates:result.mid.motion.candidates,named:result.mid.motion.named,oldPieces:result.mid.motion.oldPieces,newPieces:result.mid.motion.newPieces,rootReveal:result.mid.motion.rootReveal,clip:result.mid.motion.clip,retained:result.mid.retained,clean:cleared(result.final.motion)});
  const verdict={recordsChat:[before.globals?.top,restored.globals?.top],spot:[spot.top,spotAgain.right?.top],enh:[enh.top,enhAgain.right?.top],postReenter:{tab:afterReenter.tab,right:afterReenter.right?.top},characterOwner:characterReturn.owner,cardIdentity,selectionIdentity,into:waveSummary(into),back:waveSummary(back)};
  assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0);
  await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,method:'actual Base Office tutorial, real wheel and controls; native participant markers, pseudo animations (not old paint copy metrics), node identity, 250ms screenshot pause only',verdict,evidence},null,2),{flag:'wx'});
  console.log('MANAGEMENT SUMMARY',JSON.stringify(verdict));if(stage.endsWith('after')){assert.ok(Math.abs(verdict.recordsChat[0]-verdict.recordsChat[1])<=2,'chat anchor changed');assert.ok(Math.abs(verdict.spot[0]-verdict.spot[1])<=2&&Math.abs(verdict.enh[0]-verdict.enh[1])<=2,'side rail anchor changed');assert.equal(verdict.characterOwner,"base:variant:serika");assert.equal(cardIdentity.retained,cardsBefore.count,'natural tick replaced facility cards');assert.deepEqual(selectionIdentity.actions,["base:variant:serika"]);assert.ok(selectionIdentity.rows.every(r=>r.retained),'selection replaced unrelated roster rows');assert.ok(verdict.into.clean&&verdict.back.clean)}
}