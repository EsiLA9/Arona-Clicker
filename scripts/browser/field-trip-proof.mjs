import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as pause} from 'node:timers/promises';

const MAP='gameplay-b:map:ruins-field-trip';
const TERMINAL='gameplay-b:spot:operation_terminal';
const RECRUIT='base:spot:abydos_student_recruitment';
const attr=(name,value)=>'['+name+'='+JSON.stringify(value)+']';
const out='.test-artifacts/afterclass-b/native';
/**
 * No console, synthetic routes, domain writes or injected test content. The Base
 * recruitment spot is free and grants the three actual students. The browser
 * profile belongs to the enclosing runner; every mutation is through native
 * pointer events and the ordinary product UI.
 */
export async function runFieldTripProof({send,evaluate,wait,clickVisible,watched,ready,readSave}){
  await mkdir(out,{recursive:true});
  const results=[];
  const root='[data-field-trip-page]', entry='[data-field-trip-entry]', click='[data-trip-click]';
  const run=()=>evaluate('globalThis.__ui.game.mapRun.getFieldTrip()');
  const present=selector=>evaluate('!!document.querySelector('+JSON.stringify(selector)+')');
  const visible=selector=>evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].some(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&!e.disabled&&e.checkVisibility())`);
  const size=async (width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  const snap=async name=>{
    const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    const path=out+'/'+name+'.png';
    await writeFile(path,Buffer.from(image.data,'base64'));
    results.push({name,path,viewport:await evaluate('({width:innerWidth,height:innerHeight})'),run:await run()});
    await writeFile(out+'/partial.json',JSON.stringify(results,null,2));
    console.log('FIELD TRIP '+name);
  };
  const point=async(selector,scroll=true)=>wait(()=>evaluate(`(()=>{
    for(const el of document.querySelectorAll(${JSON.stringify(selector)})){
      if(el.disabled || !el.checkVisibility())continue;
      if(${scroll})el.scrollIntoView({block:'nearest',inline:'nearest'});
      const r=el.getBoundingClientRect();
      for(const fx of [.5,.22,.78])for(const fy of [.5,.24,.76]){
        const x=r.left+r.width*fx,y=r.top+r.height*fy,hit=document.elementFromPoint(x,y);
        if(hit&&(hit===el||el.contains(hit)))return {x,y};
      }
    }
    return null;
  })()`),'No hit-testable target: '+selector,10000);
  const mouse=async(type,coords,pressed=false)=>send('Input.dispatchMouseEvent',{
    type,...coords,button:type==='mouseMoved'?(pressed?'left':'none'):'left',buttons:pressed?1:0,
    ...(type==='mouseMoved'?{}:{clickCount:1})
  });
  const press=async p=>{await mouse('mouseMoved',p);await mouse('mousePressed',p,true)};
  const release=p=>mouse('mouseReleased',p);
  const native=async selector=>{const p=await point(selector);await press(p);await release(p);};
  const drag=async (from,to,frame)=>{
    const dst=await point(to),src=await point(from);
    await press(src);
    for(let n=1;n<=8;n++)await mouse('mouseMoved',{x:src.x+(dst.x-src.x)*n/8,y:src.y+(dst.y-src.y)*n/8},true);
    await wait(()=>present('.trip-ghost'),'drag preview not created');
    if(frame)await snap(frame);
    await release(dst);
    await pause(280);
    await wait(async()=>!(await present('.trip-ghost,.trip-guide:not(.trip-guide-hover)')),'drag preview/guide remained');
  };
  const settled=async()=>wait(async()=>{
    const r=await run(); if(!r)return false;
    const revision=await evaluate("document.querySelector('[data-field-trip-page]')?.dataset.tripRevision");
    const label=await evaluate("document.querySelector('[data-trip-click]')?.textContent");
    return String(r.revision)===revision&&label&&!label.includes('跳过')?r:false;
  },'latest run and display did not settle',30000);
  const uiDimensions=async()=>{
    const facts=await evaluate(`(()=>{
      const page=document.querySelector(${JSON.stringify(root)}),columns=[...page.querySelectorAll('.trip-layout>.next-area-column')],c=document.querySelector(${JSON.stringify(click)});
      const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      const panes=columns.map(rect),controls=rect(c),hit=document.elementFromPoint(controls.left+controls.width/2,controls.top+controls.height/2);
      return {panes,controls,hit:!!hit&&c.contains(hit),viewport:[innerWidth,innerHeight],horizontalOverflow:document.documentElement.scrollWidth-innerWidth};
    })()`);
    assert.equal(facts.panes.length,3);
    assert.ok(facts.panes[1].width>facts.panes[0].width&&facts.panes[1].width>facts.panes[2].width,'center flow should be widest');
    assert.ok(facts.panes.every(r=>r.width>180&&r.height>150&&r.bottom<=facts.viewport[1]+2),'three columns overflow viewport');
    assert.ok(facts.hit&&facts.controls.bottom<=facts.viewport[1]+1&&facts.controls.top>0,'Click not hit-testable inside viewport');
    assert.ok(facts.horizontalOverflow<=2,'page overflows horizontally');
    return facts;
  };
  const office='base:init:schale_office';
  await size(1366,768);
  await clickVisible(attr('data-init-select',office));
  await clickVisible(attr('data-init-purchase',office));
  await clickVisible(attr('data-init',office)+':not([data-init-confirm])');
  await clickVisible(attr('data-init',office)+'[data-init-confirm]');
  await wait(()=>evaluate(`__ui.game.state.activeInit===${JSON.stringify(office)}`),'office did not open');
  // Prefer real story choices and confirmation controls; never send directly to a command.
  for(let i=0;i<90&&await evaluate('__ui.game.story.isBlockingInteraction() || !!__ui.panelState.openingBanner || !!__ui.panelState.storyGate');i++){
    const control=await evaluate(`(()=>{
      for(const sel of ['[data-story-choice]','[data-story-gate-confirm]','[data-opening-confirm]','[data-opening-start]','[data-send]']){
        for(const e of document.querySelectorAll(sel)){
          if(e.disabled||!e.checkVisibility())continue;
          const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);
          if(hit&&e.contains(hit))return {x,y};
        }
      }return null;
    })()`);
    if(control){await press(control);await release(control);}await pause(160);
  }
  assert.equal(await evaluate('__ui.game.story.isBlockingInteraction()'),false,'opening remains blocked');
  // Choose the target renderer before using its Spot selection controls.
  if(!await visible('[data-theme-lab]')){
    if(await visible('#theme-palette-btn'))await native('#theme-palette-btn');
    else if(await visible('[data-next-hud-menu-toggle]'))await native('[data-next-hud-menu-toggle]');
  }
  await native('[data-theme-lab]');
  await native('.theme-lab [data-pipeline=next]');
  await native('.theme-lab [data-close]');
  const recruit=attr('data-upgrade',RECRUIT),terminal=attr('data-upgrade',TERMINAL),mapEntry=attr('data-map-entry-open',MAP);
  const showSpot=async(id,selector)=>{
    if(!await visible(selector)&&await visible(attr('data-next-spot-focus',id)))await native(attr('data-next-spot-focus',id));
    await wait(()=>visible(selector),'normal Spot action not visible: '+id);
  };
  await showSpot(RECRUIT,recruit);await native(recruit);
  await wait(()=>evaluate("['Hoshino','Serika','Shiroko'].every(id=>!!__ui.game.state.roster[id])"),'official free recruitment did not grant three students');
  if(!(await visible(mapEntry))){
    if((await evaluate(`__ui.game.state.spotLevels[${JSON.stringify(TERMINAL)}]??0`))===0){await showSpot(TERMINAL,terminal);await native(terminal);}
    await showSpot(TERMINAL,mapEntry);
  }
  await showSpot(TERMINAL,mapEntry);
  await snap('01-office-next');
  await native(mapEntry);
  await wait(()=>visible(entry),'prepared Next field trip did not mount');
  const seats=()=>evaluate("[...document.querySelectorAll('[data-trip-seat-list] [data-trip-select]')].map(e=>({id:e.dataset.tripSelect,on:e.getAttribute('aria-pressed')==='true'}))");
  assert.ok((await seats()).length>=3);
  // Explicitly exercise an empty selection guard first.
  for(const seat of (await seats()).filter(s=>s.on))await native('[data-trip-seat-list] '+attr('data-trip-select',seat.id));
  assert.equal(await evaluate("document.querySelector('[data-trip-start]').disabled"),true);
  assert.equal(await run(),null);
  for(const seat of (await seats()).slice(0,3))await native('[data-trip-seat-list] '+attr('data-trip-select',seat.id));
  const shifted=(await seats())[0].id;
  await native(attr('data-trip-row-toggle',shifted));await snap('02-party-selection-1366');
  await native('[data-trip-start]');
  const started=await settled();assert.equal(started.mapId,MAP);
  assert.equal(started.party.length,3);assert.equal(started.sceneId,'entrance');assert.equal(started.step,0);
  assert.equal(await evaluate("document.querySelectorAll('[data-field-trip-page]').length"),1);
  await uiDimensions();await snap('03-entrance-1366');
  await size(1920,1080);await uiDimensions();await snap('04-entrance-1920');
  await size(1366,768);
  await evaluate("window.__tripProofRefs={flow:document.querySelector('[data-trip-flow]'),first:document.querySelector('[data-trip-flow] [data-flow-entry-key]'),party:document.querySelector('[data-trip-party]')}");
  const retainedNodes=()=>evaluate("({flow:__tripProofRefs.flow===document.querySelector('[data-trip-flow]'),first:__tripProofRefs.first===document.querySelector('[data-trip-flow] [data-flow-entry-key]'),party:__tripProofRefs.party===document.querySelector('[data-trip-party]')})");
  const actorSel=id=>attr('data-trip-actor',id),cardSel=id=>attr('data-trip-card',id);
  const targetSel=(r,id)=>r.actors.some(a=>a.id===id)?actorSel(id):cardSel(id);
  const changeFree=(before,after)=>{
    assert.equal(after.step,before.step);
    assert.equal(after.round,before.round);
    assert.equal(after.rngCursor,before.rngCursor);
    assert.deepEqual(after.items,before.items);assert.deepEqual(after.actors,before.actors);
    assert.deepEqual(after.flow,before.flow);
  };
  let state=await settled();
  const normal=state.hand.find(c=>c.kind==='normal'&&c.replacements.some(o=>o.actionId!==c.actionId));
  assert.ok(normal,'first round contains no swappable ordinary card');
  await native(cardSel(normal.id));
  assert.equal(await evaluate(`document.querySelector(${JSON.stringify(cardSel(normal.id))}).getAttribute('aria-expanded')`),'true');
  await snap('05-expanded-card');
  await mouse('mouseMoved',await point(cardSel(normal.id)));
  assert.deepEqual(await run(),state,'hover/expansion changed gameplay state');
  await drag(cardSel(normal.id),click,'06-drag-onto-click');
  await wait(()=>visible('[data-trip-swap]'),'ordinary-card replacement chooser not visible');
  assert.deepEqual(await run(),state,'opening swap tray settled or redrew the round');
  await snap('07-swap-dialog');
  await native('[data-trip-swap-cancel]');
  assert.deepEqual(await run(),state,'cancelled replacement changed gameplay state');
  await drag(cardSel(normal.id),click);
  const choice=normal.replacements.find(o=>o.actionId!==normal.actionId);
  await native(attr('data-trip-swap-choice',choice.actionId));
  let after=await settled();
  changeFree(state,after);
  assert.equal(after.hand.find(c=>c.id===normal.id)?.actionId,choice.actionId);
  assert.equal(after.hand.filter(c=>c.id!==normal.id).length,state.hand.length-1);
  const steer=after.hand.find(c=>c.retarget&&c.targets.some(id=>id!==c.targetId));
  assert.ok(steer,'first round lacks adjustable target');
  const destination=steer.targets.find(id=>id!==steer.targetId);
  state=after;await drag(cardSel(steer.id),targetSel(state,destination),'08-aim-snap');
  after=await settled();changeFree(state,after);
  assert.equal(after.hand.find(c=>c.id===steer.id)?.targetId,destination);
  await drag(cardSel(steer.id),targetSel(after,destination));
  assert.deepEqual(await run(),after,'same target drop changed gameplay state');
  assert.deepEqual(await retainedNodes(),{flow:true,first:true,party:true});

  // Prefer explicit, legal cards and targets. Do not rely on the game's
  // stochastic default hand to demonstrate an open crate and a successful gate.
  const aim=async (cardId,targetId)=>{
    const current=await settled(),card=current.hand.find(c=>c.id===cardId);
    if(!card||card.targetId===targetId||!card.retarget||!card.targets.includes(targetId))return current;
    await drag(cardSel(card.id),targetSel(current,targetId));
    const next=await settled();
    assert.equal(next.hand.find(c=>c.id===cardId)?.targetId,targetId);
    changeFree(current,next);
    return next;
  };
  const choose=async(cardId,actions,targetId)=>{
    let current=await settled(),card=current.hand.find(c=>c.id===cardId);
    if(!card||card.kind!=='normal')return current;
    if(!actions.includes(card.actionId)||!card.targets.includes(targetId)){
      const replacement=actions.map(id=>card.replacements.find(c=>c.actionId===id&&c.targets.includes(targetId))).find(Boolean);
      if(!replacement)return current;
      await drag(cardSel(card.id),click);
      await wait(()=>visible('[data-trip-swap]'),'tactical swap did not open');
      await native(attr('data-trip-swap-choice',replacement.actionId));
      const next=await settled();changeFree(current,next);current=next;
    }
    return aim(cardId,targetId);
  };
  const prepare=async()=>{
    const current=await settled();
    if(current.phase!=='ready')return current;
    const opponent=id=>current.actors.find(a=>a.side==='opponent'&&a.specId===id&&!a.retired)?.id;
    const targets=current.actors.filter(a=>a.side==='opponent'&&!a.retired&&a.kind!=='scenery');
    const gate=opponent('gate'),crate=opponent('crate'),safety=opponent('safety-gate');
    const eligible=current.hand.filter(c=>c.kind==='normal'&&current.actors.find(a=>a.id===c.ownerId)?.side==='party');
    // One normal card actively pursues the optional crate when available;
    // the remaining two open the gate during the very same committed round.
    if(current.sceneId==='entrance'){
      for(let i=0;i<eligible.length;i++){
        const preferred=i===0&&crate?crate:gate??crate;
        if(preferred)await choose(eligible[i].id,['inspect','strike'],preferred);
      }
      return settled();
    }
    for(let i=0;i<eligible.length;i++){
      const target=safety?targets.find(a=>a.id===safety):targets[i%targets.length];
      if(!target)continue;
      const actions=target.kind==='doubt'?['ask']:
        target.kind==='information'?['inspect']:
        target.kind==='openable'?['inspect','strike']:['aim-shot','strike'];
      await choose(eligible[i].id,actions,target.id);
    }
    return settled();
  };
  await prepare();
  // Disable the longer animation for first round, then enable it for later rounds.
  if(await evaluate("document.querySelector('[data-trip-motion-toggle]').getAttribute('aria-pressed')==='true'"))await native('[data-trip-motion-toggle]');
  const round=async(name,manualPlayback=false)=>{
    const before=await settled();await native(click);
    if(await visible('[data-trip-exit]')){
      assert.equal((await run()).revision,before.revision);
      await snap('route-fork');await native('[data-trip-exit="terminal"]');
    }
    // Authoritative state commits immediately and is independent from visual clocks.
    const committed=await wait(async()=>{const r=await run();return r?.step===before.step+1?r:false;},'one Click did not advance exactly one step');
    if(manualPlayback){
      await snap(name+'-animating');
      if(await evaluate("document.querySelector('[data-trip-click]')?.textContent.includes('跳过')"))await native(click);
    }
    const done=await settled();
    assert.equal(done.step,before.step+1,'one Click or skip produced multiple writes');
    assert.deepEqual(done,committed);
    assert.deepEqual(await retainedNodes(),{flow:true,first:true,party:true},'flow or sidebar remounted on local refresh');
    const flowIDs=await evaluate("[...document.querySelectorAll('[data-trip-flow] [data-flow-entry-key]')].map(e=>e.dataset.flowEntryKey)");
    assert.equal(new Set(flowIDs).size,flowIDs.length,'duplicate flow identities');
    return done;
  };
  let progress=await round('09-quick');
  assert.equal(progress.items.filter(i=>i.id==='maintenance-part').reduce((n,i)=>n+i.count,0),1,'same-round crate did not grant exactly one part');
  await native('[data-trip-motion-toggle]');
  // If scene gate already opened, continuing still means exactly one explicit step.
  if(progress.status==='inProgress'){await prepare();progress=await round('10-playback',true);}
  if(progress.status==='inProgress'){await prepare();progress=await round('11-third-round');}
  await snap('12-after-three-steps');
  // Modal/selection stays read-only; test independent item tray.
  const beforeTray=await run();
  await native('[data-trip-controls] [data-trip-items-toggle]');
  await wait(()=>visible('[data-trip-items]'),'item tray not visible');
  await snap('13-carried-items');
  await native('[data-trip-items-close]');
  assert.deepEqual(await run(),beforeTray);
  if(progress.status==='inProgress'){
    await native('[data-trip-return]');await wait(()=>visible(entry),'return to preparation failed');
    await native('[data-trip-resume]');await wait(()=>visible(root),'reenter failed');
    assert.deepEqual(await settled(),progress,'warm reentry redrew the hand');
    await native('[data-trip-return]');await wait(()=>visible(entry),'second warm return failed');
    await native('[data-map-entry-leave]');await showSpot(TERMINAL,mapEntry);
    // Manual save through ordinary Next/Legacy save page, then cold reload.
    if(!await visible('[data-service=settings]')&&await visible('[data-next-hud-menu-toggle]'))await native('[data-next-hud-menu-toggle]');
    await native('[data-service=settings]');await native('[data-service=saves]');
    const save=await visible('[data-saves-action=save]')?'[data-saves-action=save]':'#save-game';
    const saved=await readSave();
    await native(save);
    await wait(async()=>((await readSave()).save>saved.save),'manual save revision did not advance');
    const oldTime=await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});await ready(oldTime);
    const restored=await wait(()=>run(),'cold reload dropped active run');
    assert.deepEqual(restored,progress,'cold reload changed round, hand, random cursor or items');
    if(!await visible(root)){await showSpot(TERMINAL,mapEntry);await native(mapEntry);await native('[data-trip-resume]');}
    progress=await settled();
    await evaluate("window.__tripProofRefs={flow:document.querySelector('[data-trip-flow]'),first:document.querySelector('[data-trip-flow] [data-flow-entry-key]'),party:document.querySelector('[data-trip-party]')}");
    await snap('14-cold-resume');
  }
  // Complete the remainder of the real route using only legal pointer actions.
  for(let i=0;i<55&&progress.status==='inProgress';i++){
    const oldScene=progress.sceneId;
    await prepare();progress=await round('finish-'+i);
    if(progress.sceneId!==oldScene)await snap('route-'+progress.sceneId);
  }
  assert.equal(progress.status,'success','ordinary prepared team did not finish the route');
  assert.equal(progress.phase,'won');
  assert.ok(progress.outcomes.some(o=>o.sceneId==='entrance'&&o.outcome==='success'),'gate success missing');
  assert.ok(progress.items.some(i=>i.id==='maintenance-part'&&i.count===1),'not exactly one crate discovery');
  await snap('15-finished');
  await native(click);
  await showSpot(TERMINAL,mapEntry);
  assert.equal(await present(root),false);
  await snap('16-return');
  assert.equal(watched.filter(e=>e.exceptionDetails).length,0,'unexpected browser exceptions');
  const result={passed:true,entry:'normal /game; free base recruitment and real Spot; no developer writes',screens:results.map(x=>x.name),lastRun:await run(),uncaught:0};
  await writeFile(out+'/result.json',JSON.stringify(result,null,2));
  console.log('FIELD TRIP PROOF '+JSON.stringify(result));
}
