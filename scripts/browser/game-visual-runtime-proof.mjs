import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

// Same fixed UI flow before/after. All commands are via actual player controls;
// clock samples observe real ticks. This is end-to-end wall time, not CPU timing.
export async function runGameVisualRuntimeProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_VISUAL_STAGE??'before';
  assert.ok(/^[a-z0-9-]+$/.test(stage));
  const path='.test-artifacts/game-visual-runtime-'+stage;
  const version=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  const sourceChanges=execFileSync('git',['diff','--name-only','HEAD','--','src'],{encoding:'utf8'}).trim();
  const browser=await send('Browser.getVersion');
  const viewport={width:1418,height:902,deviceScaleFactor:1,mobile:false};
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const available=s=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e||e.matches(":disabled,[aria-disabled=true]"))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden";})()');
  const state=()=>evaluate(`(()=>{
    const game=__ui.game,app=document.querySelector('#app');
    return {renderer:app?.dataset.gamePageRenderer,preference:app?.dataset.gamePagePreference,route:__ui.workspaceLocation().route.kind,
      area:game.state.currentAreaId,frames:game.state.totalFrames,blocked:game.story.isBlockingMovement(),
      level:game.state.spotLevels['base:spot:credit_printer']??0,credit:game.getView().resources['base:resource:credit']??0,
      focus:__ui.panelState.nextAreaSpotId??null,primary:document.querySelector('[data-next-page-root]')?.style.getPropertyValue('--game-primary')??''};
  })()`);
  const main='base:area:schale_main',library='base:area:schale_library',printer='base:spot:credit_printer',terminal='base:spot:comms_terminal';
  const focus=id=>'[data-next-area-right] [data-next-spot-focus='+JSON.stringify(id)+']';
  const purchase='[data-next-area-right] [data-upgrade='+JSON.stringify(printer)+']';
  const area=id=>'[data-area='+JSON.stringify(id)+']';
  const hero='[data-area-workspace-open='+JSON.stringify(main)+']';
  const openTheme=async()=>{
    if(!await available('[data-theme-lab]'))await clickVisible('#theme-palette-btn');
    await clickVisible('[data-theme-lab]');
    await wait(()=>available('.theme-lab [data-pipeline=next]'),'theme tool');
  };
  const expect=async (route,renderer='next',where)=>wait(async()=>{const s=await state();return s.route===route&&s.renderer===renderer&&(!where||s.area===where)&&s;},'route '+route+'/'+renderer+'/'+where,12000);
  const menu=async service=>{
    if(await available('[data-next-hud-menu-toggle]'))await clickVisible('[data-next-hud-menu-toggle]');
    await clickVisible('[data-service='+service+']');
  };
  async function finishStory(){
    for(let i=0;i<100;i++){
      const s=await state();
      if(!s.blocked&&await available('[data-area-workspace-open]'))return;
      for(const action of ['[data-story-choice]:not([disabled])','[data-story-card-token]:not([aria-disabled=true])','[data-send]:not([disabled])']){
        if(!await available(action))continue;
        if(action.includes('data-send')&&await evaluate('document.querySelector("[data-send]")?.classList.contains("idle")'))break;
        await clickVisible(action);break;
      }
      await new Promise(r=>setTimeout(r,250));
    }
    throw Error('welcome did not release area gate');
  }
  const receipts=[],screenshots=[];
  async function screenshot(name){
    const file=path+'-'+name+'.png';
    const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});
    screenshots.push(file);
  }

  // Install transient instrument once. Count actual DOM mutation records and
  // registration calls only during measured windows; no production probes.
  await enterOffice(api);
  await openTheme();await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  await expect('game','next',main);await finishStory();
  await settle();
  await evaluate(`(()=>{
    const selectors={root:'[data-next-page-root]',hud:'[data-next-game-hud]',left:'[data-next-area-left]',center:'[data-next-area-center]',right:'[data-next-area-right]',chat:'.chat-stream',send:'[data-send]',focus:'[data-next-area-right] [data-next-spot-focus="base:spot:credit_printer"]',price:'[data-next-area-right] [data-upgrade="base:spot:credit_printer"]'};
    const nodes=()=>Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,document.querySelector(s)]));
    let current=null;
    const count=mutations=>{if(!current)return;for(const m of mutations){
      current.mutations[m.type]++;if(m.type==='childList'){current.mutations.added+=m.addedNodes.length;current.mutations.removed+=m.removedNodes.length;}
    }};
    const observer=new MutationObserver(count);observer.observe(document.querySelector('#app'),{subtree:true,childList:true,attributes:true,characterData:true});
    const original=EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener=function(...args){if(current)current.bindings++;return original.apply(this,args);};
    const mark=event=>{if(current&&event.isTrusted&&current.clickAt===undefined)current.clickAt=performance.now();};
    original.call(document,'click',mark,true);
    window.__visualProof={begin(){
      observer.takeRecords();current={start:performance.now(),nodes:nodes(),mutations:{childList:0,attributes:0,characterData:0,added:0,removed:0},bindings:0};
    },end(){
      count(observer.takeRecords());const now=performance.now(),present=nodes();
      const result={wallMs:now-current.start,clickToSettledMs:current.clickAt===undefined?null:now-current.clickAt,
        mutations:current.mutations,eventListenerRegistrationCalls:current.bindings,
        retained:Object.fromEntries(Object.entries(current.nodes).map(([k,node])=>[k,node?node===present[k]:null]))};
      current=null;return result;
    },dispose(){current=null;observer.disconnect();document.removeEventListener('click',mark,true);EventTarget.prototype.addEventListener=original;delete window.__visualProof;}};
  })()`);
  async function measure(group,action,condition,warmup=false){
    const before=await state();
    await evaluate('window.__visualProof.begin()');
    await action();
    if(condition)await condition();
    await settle();
    const sample=await evaluate('window.__visualProof.end()');
    const after=await state();
    receipts.push({group,warmup,before,after,...sample});
    console.log('VISUAL',group,warmup?'warmup':'sample',JSON.stringify({ms:sample.wallMs,click:sample.clickToSettledMs,mutations:sample.mutations,retained:sample.retained}));
    return after;
  }
  await screenshot('chat');
  if((await state()).level===0){
    await clickVisible(purchase);await wait(async()=> (await state()).level===1,'actual printer unlock');
  }
  // Optional threshold receipt uses the exact same real profile/bootstrap and
  // instrumentation, but does not affect the common repeated performance run.
  if(process.env.ARONA_VISUAL_THRESHOLD_ONLY==='1'){
    const price='[data-next-area-right] [data-upgrade='+JSON.stringify(printer)+']';
    const quoted=()=>evaluate(`(()=>{
      const level=__ui.game.state.spotLevels['base:spot:credit_printer']??0;
      const row=document.querySelector('[data-next-area-right] [data-upgrade="base:spot:credit_printer"]');
      return {level,credit:__ui.game.getView().resources['base:resource:credit']??0,enabled:!row?.disabled,
        quote:__ui.game.spot.getPaymentOptions('base:spot:credit_printer',level?'upgrade':'unlock')};
    })()`);
    // Spend a real available quote first, so the next cost is above the
    // balance on the same unmodified save. No grants or forced time.
    await wait(()=>available(price),'initial upgrade affordable',30000);
    const boughtFrom=await quoted();
    await measure('threshold-setup-upgrade',()=>clickVisible(price),()=>wait(async()=> (await state()).level===boughtFrom.level+1,'upgrade commit'));
    const before=await quoted();
    assert.equal(before.enabled,false,'not below next threshold; do not manufacture a crossing');
    const intervals=[];
    for(let i=0;i<40;i++){
      const start=(await state()).frames,quoteBefore=await quoted();
      await measure('threshold-natural-tick',()=>wait(async()=> (await state()).frames>start,'threshold tick',9000));
      const quoteAfter=await quoted();intervals.push({quoteBefore,quoteAfter});
      if(quoteAfter.enabled)break;
    }
    const after=await quoted();assert.equal(after.enabled,true,'actual purchase threshold never crossed');
    await screenshot('threshold-crossed');
    await evaluate('window.__visualProof.dispose()');
    assert.equal(api.watched.filter(row=>row.exceptionDetails).length,0);
    const report={stage,version,sourceChanges,browser,viewport,entry:'/game',method:'isolated real engine; actual purchase then natural ticks, no injected state. Mutation/registration counts and measured wall from the shared observer.',before,after,intervals,receipts,screenshots};
    await writeFile(path+'.json',JSON.stringify(report,null,2),{flag:'wx'});
    console.log('THRESHOLD SUMMARY',JSON.stringify({before,after,intervals:intervals.length,version}));
    return;
  }
  // Warm-up plus measured fixed natural ticks. Start just after seeing a
  // frame count advance; interval includes the natural waiting-to-tick time.
  for(let i=0;i<8;i++){
    const start=(await state()).frames;
    await measure('natural-tick',async()=>wait(async()=> (await state()).frames>start,'natural tick',9000),undefined,i===0||i===1);
  }
  // One actual threshold crossing, measured separately if the game is still
  // below quote; otherwise report no crossing observed rather than invent it.
  const thresholdInitiallyEnabled=await available(purchase);
  if(!thresholdInitiallyEnabled)await measure('purchase-threshold-wait',async()=>wait(()=>available(purchase),'threshold',30000));
  const level=(await state()).level;
  await measure('actual-upgrade',()=>clickVisible(purchase),()=>wait(async()=> (await state()).level===level+1,'upgrade commit'));
  await screenshot('upgraded');
  for(let i=0;i<4;i++){
    const warm=i===0;
    await measure('chat-to-area',()=>clickVisible(hero),()=>expect('area','next',main),warm);
    await measure('focus-printer',()=>clickVisible(focus(printer)),()=>wait(async()=> (await state()).focus===printer,'printer focus'),warm);
    await measure('focus-terminal',()=>clickVisible(focus(terminal)),()=>wait(async()=> (await state()).focus===terminal,'terminal focus'),warm);
    await measure('focus-back',()=>clickVisible('[data-next-spot-back]'),()=>wait(async()=> !(await state()).focus,'clear focus'),warm);
    if(i===1)await screenshot('area');
    await measure('area-to-chat',()=>clickVisible('[data-area-workspace-leave]'),()=>expect('game','next',main),warm);
  }
  for(let i=0;i<3;i++){
    await measure('travel-library',()=>clickVisible(area(library)),()=>expect('game','next',library),i===0);
    await measure('travel-main',()=>clickVisible(area(main)),()=>expect('game','next',main),i===0);
  }
  await openTheme();
  await clickVisible('.theme-lab [data-recipe-open]');await clickVisible('.theme-lab [data-live-preview]');
  for(let i=0;i<3;i++){
    for(const [target,downs] of [['yellow',2],['blue',1]]){
      const old=(await state()).primary;
      const key=async(key,code)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});};
      // Native select through real input, not synthetic DOM/engine command.
      await clickVisible('.theme-lab [data-palette]');
      await measure('palette-'+target,async()=>{await key('Home',36);for(let n=0;n<downs;n++)await key('ArrowDown',40);await key('Enter',13);},
        ()=>wait(async()=>{const s=await state();return s.primary!==old&&await evaluate('document.querySelector(".theme-lab [data-palette]").value==='+JSON.stringify(target));},'palette '+target),i===0);
    }
  }
  await screenshot('palette');
  await clickVisible('.theme-lab [data-close]');
  if(process.env.ARONA_VISUAL_CORE_ONLY!=='1')for(let i=0;i<3;i++){
    await measure('records-enter',()=>menu('records'),()=>expect('service','next'),i===0);
    await measure('records-return',()=>clickVisible('[data-service=game]'),()=>expect('game','next',main),i===0);
    await measure('bag-fallback',()=>clickVisible('[data-service=inventory]'),()=>expect('service','legacy'),i===0);
    await measure('bag-return',()=>clickVisible('.inventory-trace [data-service=game]'),()=>expect('game','next',main),i===0);
  }
  await screenshot('returned');
  await evaluate('window.__visualProof.dispose()');
  assert.equal(api.watched.filter(row=>row.exceptionDetails).length,0,'browser uncaught exception');
  const percentile=(values,p)=>{const s=[...values].sort((a,b)=>a-b);return s[Math.max(0,Math.ceil(s.length*p)-1)];};
  const groups={};
  for(const name of [...new Set(receipts.map(r=>r.group))]){
    const samples=receipts.filter(r=>r.group===name&&!r.warmup),times=samples.map(r=>r.wallMs);
    const clicks=samples.map(r=>r.clickToSettledMs).filter(x=>x!==null);
    groups[name]={n:samples.length,rawMs:times,median:percentile(times,.5),p95:percentile(times,.95),clickRawMs:clicks,clickMedian:percentile(clicks,.5),clickP95:percentile(clicks,.95)};
  }
  const report={stage,version,sourceChanges,browser,viewport,entry:'/game',mode:'formal isolated Chrome profile; native pointer/keyboard and real engine ticks',
    method:'DOM MutationObserver records + direct added/removed node counts inside #app; identity of key nodes, and all addEventListener registrations in each sample (not active listener count). Wall time includes wait, CDP polling and two requestAnimationFrame callbacks; click latency first trusted click to settled window end; not CPU time. Natural tick includes clock interval. Warmup receipts retained but excluded. Nearest-rank percentiles.',thresholdInitiallyEnabled,groups,receipts,screenshots};
  await writeFile(path+'.json',JSON.stringify(report,null,2),{flag:'wx'});
  console.log('VISUAL SUMMARY',JSON.stringify({stage,version,browser:browser.product,thresholdInitiallyEnabled,groups}));
}
