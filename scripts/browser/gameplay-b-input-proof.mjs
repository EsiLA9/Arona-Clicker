import assert from 'node:assert/strict';

/** Actual Chromium pointer/keyboard through the mounted product Map workspace. Developer console
 * only provisions temporary students + a known bundled map; no domain method is invoked by proof. */
export async function runGameplayBInputProof({send,evaluate,wait,clickVisible,watched}) {
  const inspect=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)})?.isConnected`);
  const key=async (key,virtual)=>{
    const params={key,code:key,windowsVirtualKeyCode:virtual,nativeVirtualKeyCode:virtual};
    // Enter needs character-producing keyDown to activate a focused native button.
    // rawKeyDown/keyUp alone delivered keys but no click in Chromium.
    await send('Input.dispatchKeyEvent',key==='Enter'?{type:'keyDown',...params,text:'\r',unmodifiedText:'\r'}:{type:'rawKeyDown',...params});
    await send('Input.dispatchKeyEvent',{type:'keyUp',...params});
  };
  const consoleInput=async text=>{
    if(!await inspect('.gameplay-b-test-console[open]'))await clickVisible('.gameplay-b-test-console-toggle');
    await clickVisible('#gameplay-b-test-console-command');
    for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
    await send('Input.insertText',{text});
    await clickVisible('[data-test-console-run]');
  };
  await clickVisible('.gameplay-b-test-console-toggle');
  await clickVisible('[data-training-office]');
  await wait(()=>evaluate(`__ui.game.state.activeInit==='base:init:schale_office'`),'office fixture missing');
  await consoleInput('获得角色 星野 芹香 白子');
  await wait(()=>evaluate(`!!__ui.game.state.roster?.Shiroko&&!!__ui.game.state.roster?.Serika`),'student fixture missing');
  await consoleInput('startMap gameplay-b:map:minimal-battle --move-to battle');
  await wait(()=>inspect('[data-map-workspace-region]'),'map workspace did not mount');
  assert.equal(await evaluate(`__ui.game.mapRun.getSnapshot()?.mapId`),'gameplay-b:map:minimal-battle');
  await wait(()=>evaluate(`__ui.game.mapRun.getSnapshot()?.activeEncounter?.nodeId==='battle'`),'temporary battle fixture did not mount');
  const snapshot=()=>evaluate(`(()=>{
    const run=__ui.game.mapRun.getSnapshot(),v=__ui.game.mapRun.getWorkspaceView(run.runId);
    const relation=v.relations.find(r=>r.canSelectTarget&&r.candidates.length>=2);
    const obj=ref=>{const s=ref.scope;return JSON.stringify([s.runId,s.mapId,s.nodeId,s.activityId,s.round,ref.kind,ref.id]);};
    return {runId:run.runId,commit:run.commitVersion,step:run.step,draft:relation?.draft.draftVersion,key:relation?.key,
      selected:relation?.selectedTarget?obj(relation.selectedTarget):null,candidates:relation?.candidates.map(obj),
      ghosts:document.querySelectorAll('.map-workspace__target-drag-preview').length,drop:document.querySelectorAll('[data-map-role-drop]').length};
  })()`);
  const sourceSelector=key=>`[data-map-card-entry~="editTarget"][data-map-relation-key=${JSON.stringify(key)}], [data-map-target-edit=${JSON.stringify(key)}]`;
  const targetSelector=key=>`[data-map-object-key=${JSON.stringify(key)}]`;
  const point=async selector=>wait(()=>evaluate(`(()=>{const all=[...document.querySelectorAll(${JSON.stringify(selector)})];for(const el of all){const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;for(const f of [.5,.35,.65]){let x=r.left+r.width*f,y=r.top+r.height*.5;let hit=document.elementFromPoint(x,y);if(hit&&(el===hit||el.contains(hit)))return {x,y};}}return null;})()`),'no hit-testable drag endpoint '+selector,10000);
  const press=async p=>{await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...p});};
  const move=async(from,to)=>{for(let i=1;i<=5;i++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,modifiers:0,x:from.x+(to.x-from.x)*i/5,y:from.y+(to.y-from.y)*i/5});};
  const release=p=>send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,...p});
  const same=(a,b)=>assert.deepEqual([a.selected,a.draft,a.commit,a.step],[b.selected,b.draft,b.commit,b.step]);
  const clean=()=>wait(async()=>{const s=await snapshot();return s.ghosts===0&&s.drop===0;},'drag decorations did not release');
  const begin=async(base,to)=>{
    const from=await point(sourceSelector(base.key));
    const dx=to.x-from.x,dy=to.y-from.y,dist=Math.hypot(dx,dy);
    const first={x:from.x+dx*12/dist,y:from.y+dy*12/dist};
    const realm=await evaluate('performance.timeOrigin');
    await press(from);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,modifiers:0,...first});
    await move(first,to);
    await wait(()=>evaluate(`performance.timeOrigin===${realm}&&document.querySelectorAll('.map-workspace__target-drag-preview').length===1`),'native pointer drag not activated (or document reloaded)');
    return from;
  };
  const initial=await snapshot();assert.ok(initial.key&&initial.candidates?.length>=2,'bundled battle has no selectable relation');
  const newTarget=initial.candidates.find(t=>t!==initial.selected);assert.ok(newTarget);
  let to=await point(targetSelector(newTarget));
  await begin(initial,to);await key('Escape',27);await release(to);await clean();same(initial,await snapshot());
  const wrong=await evaluate(`(()=>{for(const x of [12,innerWidth-12,innerWidth/2])for(const y of [12,innerHeight-12,48]){const e=document.elementFromPoint(x,y);if(e&&!e.closest('[data-map-object-key]'))return {x,y};}return null;})()`);assert.ok(wrong);
  await begin(initial,wrong);await release(wrong);await clean();same(initial,await snapshot());
  to=await point(targetSelector(newTarget));await begin(initial,to);await release(to);await clean();
  const after=await wait(async()=>{const s=await snapshot();return s.selected===newTarget?s:false;},'actual drop did not select requested target');
  assert.equal(after.commit,initial.commit);assert.equal(after.draft,initial.draft+1);
  console.log('GAMEPLAY B POINTER STAGES '+JSON.stringify({cancel:true,wrong:true,drop:true,oneDraft:after.draft-initial.draft,commitDelta:after.commit-initial.commit}));
  // Resize real viewport; after remount, reselect current relation and use real keyboard leave while pointer held.
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:850,deviceScaleFactor:1,mobile:false});
  await wait(()=>inspect('[data-map-workspace-region]'),'map disappeared after resize');
  await clean();same(after,await snapshot());
  console.log('GAMEPLAY B RESIZE STAGE '+JSON.stringify({selectionRetained:true,decorationsReleased:true}));
  await send('Emulation.clearDeviceMetricsOverride');
  const beforeLeave=await snapshot();const alternate=beforeLeave.candidates.find(t=>t!==beforeLeave.selected);to=await point(targetSelector(alternate));
  await begin(beforeLeave,to);
  const backSelector=await inspect('[data-map-back-to-entry]')?'[data-map-back-to-entry]':'[data-map-back]';
  await evaluate(`document.querySelector(${JSON.stringify(backSelector)})?.focus()`);
  await key('Enter',13);
  await release(to);
  await wait(async()=>!await inspect('[data-map-workspace-region]'),'actual map back did not leave route');
  assert.equal(await evaluate(`document.querySelectorAll('.map-workspace__target-drag-preview').length`),0);
  const retained=await snapshot();same(beforeLeave,retained);
  assert.equal(retained.runId,beforeLeave.runId);
  assert.equal(retained.ghosts,0);assert.equal(retained.drop,0);
  console.log('GAMEPLAY B EXIT STAGE '+JSON.stringify({sameRun:true,commit:retained.commit,draft:retained.draft,ghosts:retained.ghosts,drop:retained.drop}));
  // Developer start has no mapEntrySource. Return to the game, acquire the actual
  // free bundled terminal and finish the genuine opening story as normal UI input.
  if(!await inspect('[data-map-entry-continue-run]')) {
    const selector='[data-map-entry-open="gameplay-b:map:minimal-battle"]';
    if(!await inspect(selector))await clickVisible('[data-upgrade="gameplay-b:spot:operation_terminal"]');
    const ready=()=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});return !!e&&!e.disabled&&e.checkVisibility()&&!__ui.game.story.isBlockingInteraction()&&!__ui.panelState.openingBanner;})()`);
    for(let i=0;i<80&&!await ready();i++){
      const control=await evaluate(`(()=>{for(const e of document.querySelectorAll('[data-send],[data-story-choice],[data-story-gate-confirm],[data-opening-confirm],[data-opening-start]')){if(e.disabled||!e.checkVisibility())continue;const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);if(hit&&(hit===e||e.contains(hit)))return {x,y};}return null})()`);
      if(control){await press(control);await release(control);}
      await new Promise(r=>setTimeout(r,250));
    }
    await wait(ready,'real terminal entry remained gated');
    await clickVisible(selector);
    await wait(()=>inspect('[data-map-entry-continue-run]'),'real map preparation did not offer continue');
  }
  await clickVisible('[data-map-entry-continue-run]');
  await wait(()=>inspect('[data-map-workspace-region]'),'actual re-entry did not mount');
  await clean();const reentered=await snapshot();same(beforeLeave,reentered);assert.equal(reentered.runId,beforeLeave.runId);
  const exceptions=watched.filter(e=>e.exceptionDetails);assert.equal(exceptions.length,0);
  console.log('GAMEPLAY B INPUT PROOF '+JSON.stringify({map:'gameplay-b:map:minimal-battle',entry:'real developer console battle fixture; no domain command used for tested pointer gestures',drag:true,cancel:true,wrong:true,resize:true,leaveAndReturn:true,oneDraft:after.draft-initial.draft,commitDelta:after.commit-initial.commit,uncaught:exceptions.length}));
}
