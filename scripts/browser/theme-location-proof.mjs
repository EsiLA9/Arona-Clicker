/** Native browser proof for actual world/Area navigation; never modifies player state or content fixtures.
 * Reproduce with ARONA_TEST_PORT=34627 ARONA_TEST_CHROME=/tmp/chromium node scripts/check-browser-adoption.mjs --theme-locations
 */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {verifyThemeTransactions,verifyControlInk} from './theme-repair-proof.mjs';
import {enterOffice} from './editor-theme-proof.mjs';
export async function runThemeLocationProof(api){
  const {evaluate,send,wait,clickVisible,watched}=api;
  const legacyOnly=process.env.ARONA_THEME_LOCATIONS_LEGACY_ONLY==='1';
  const report={kind:legacyOnly?'real-world-location-legacy-baseline':'real-world-location-proof',revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    noStateMutation:true,scenes:[],previewScenes:[],actions:[],blockers:[],passed:false};
  const visible=s=>evaluate(`Array.from(document.querySelectorAll(${JSON.stringify(s)})).some(e=>!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&e.getBoundingClientRect().width>0)`);
  const state=()=>evaluate('({init:__ui.game.state.activeInit,area:__ui.game.state.currentAreaId,activeTheme:__ui.game.state.activeTheme,running:__ui.game.running,blocked:__ui.game.story.isBlockingMovement()})');
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const shot=async name=>{const f='.test-artifacts/theme-location-'+name+'.png';const {data}=await send('Page.captureScreenshot',{format:'png'});await writeFile(f,Buffer.from(data,'base64'));return f};
  async function openLab(){
    if(!await visible('.theme-lab [data-pipeline]')){
      if(!await visible('[data-theme-float].open [data-theme-lab]'))await clickVisible('#theme-palette-btn');
      await clickVisible('[data-theme-lab]');
    }
    await wait(()=>visible('.theme-lab [data-pipeline]'),'lab did not appear',5000);
  }
  async function closeLab(){
    if(await visible('.theme-lab [data-close]')) await clickVisible('.theme-lab [data-close]');
    if(await visible('[data-theme-float].open [data-theme-float-close]')) await clickVisible('[data-theme-float].open [data-theme-float-close]');
  }
  async function switchTo(next){
    if(await evaluate('__ui.nextTheme')!==next){
      await openLab();await clickVisible('.theme-lab [data-pipeline="'+(next?'next':'legacy')+'"]');
      await wait(()=>evaluate('__ui.nextTheme === '+next+" && document.documentElement.hasAttribute('data-theme-next') === "+next),'pipeline not applied',6000);
      await closeLab();
    }
    await settle();
  }
  const snapshot=()=>evaluate(`(()=>{
    const ctrl=__ui, game=ctrl.game, root=document.documentElement;
    const canvas=document.querySelector('#ui-background-layer')||document.querySelector('.console-background');
    const css=e=>{const s=getComputedStyle(e);return {text:(e.innerText||e.textContent||'').trim().slice(0,80),
      color:s.color,backgroundColor:s.backgroundColor,backgroundImage:s.backgroundImage.slice(0,250),urlCount:(s.backgroundImage.match(/url\\(/g)||[]).length,
      opacity:s.opacity,blend:s.backgroundBlendMode,mixBlend:s.mixBlendMode,size:s.backgroundSize,position:s.backgroundPosition,visible:e.checkVisibility({visibilityProperty:true,opacityProperty:true}),
      attachment:s.backgroundAttachment,rect:[Math.round(e.getBoundingClientRect().width),Math.round(e.getBoundingClientRect().height)]}};
    const r=getComputedStyle(root), actual=canvas?Array.from(canvas.querySelectorAll('[data-background-layer],[data-next-decoration]')).map(e=>({layer:e.getAttribute('data-background-layer')||e.getAttribute('data-next-decoration'),...css(e)})):[];
    const raw=ctrl.nextTheme?ctrl.themeSession.readScene():null, receipt=ctrl.nextTheme&&canvas?ctrl.themeSession.receipt(canvas):null;
    const areaTheme=game.registry.areas.get(game.state.currentAreaId)?.theme,initTheme=game.registry.inits.get(game.state.activeInit)?.theme,assetIds=new Set();
    const walk=value=>{if(!value||typeof value!=='object')return;if(value.kind==='image'&&typeof value.value==='string')assetIds.add(value.value);for(const item of Object.values(value))walk(item)};
    walk(areaTheme);walk(initTheme);
    const assetSources=[...assetIds].map(id=>({id,definition:game.pics.defOf(id),resolvedPrefix:game.pics.urlOf(id)?.slice(0,64)}));
    return {init:game.state.activeInit,area:game.state.currentAreaId,source:ctrl.themeSource,next:ctrl.nextTheme,areaTheme,initTheme,assetSources,
      declaration:raw?{sourceId:raw.sourceId,initId:raw.display.initId,local:raw.local?.id,init:raw.init?.id}:null,
      receipt:receipt?{epoch:receipt.epoch,key:receipt.plan?.key,children:receipt.plan?.children?.map(c=>({id:c.id,styles:c.styles}))}:null,
      primary:r.getPropertyValue('--ac-primary').trim(),semanticPrimary:r.getPropertyValue('--theme-node-primary').trim()||r.getPropertyValue('--cyan').trim(),legacyTokens:ctrl.nextTheme?null:game.colorSystem.runtimeTheme().tokens,rootColor:r.color,rootBackground:r.backgroundColor,rootInlinePrimary:root.style.getPropertyValue('--ac-primary'),selectorNodes:Array.from(ctrl.root.querySelectorAll('.selector-shell')).map(e=>({hidden:e.hidden,connected:e.isConnected,visible:e.checkVisibility(),rect:[e.getBoundingClientRect().width,e.getBoundingClientRect().height]})),
      canvas:canvas?css(canvas):null,layers:actual,columns:Array.from(document.querySelectorAll('[data-workspace-column]')).map(e=>({column:e.dataset.workspaceColumn,...css(e)})),
      title:document.querySelector('.area-hero h2')?.textContent,blocked:game.story.isBlockingMovement()};
  })()`);
  async function compare(name,area){
    const original=await state();assert.equal(original.area,area);
    const results={name,mode:'actual',original,comparisons:[]};
    for(const next of (legacyOnly?[false]:[false,true])){
      await switchTo(next);
      let view=await snapshot();
      try{
        await wait(async()=>{view=await snapshot();return view.init===original.init&&view.area===area&&view.title&&(view.semanticPrimary||view.primary)&&view.canvas},name+' missing mounted game content: '+JSON.stringify({title:view.title,primary:view.primary,canvas:view.canvas}),6000);
      }catch(error){
        view=await snapshot();view.screenshot=await shot(name+'-'+(next?'next':'legacy')+'-incomplete');
        report.blockers.push({scene:name,pipeline:next?'next':'legacy',error:String(error),snapshot:view});
        results.comparisons.push(view);console.error(name,next?'Next':'Legacy',String(error),view.selectorNodes);continue;
      }
      assert.equal(view.init,original.init);assert.equal(view.area,area);
      assert.ok(view.title&&(view.semanticPrimary||view.primary)&&view.canvas, name+' missing mounted game content');
      assert.ok(view.columns.length>=2,name+' missing game columns');
      // Actual computed surfaces, not recomputing a new plan to stand in for the DOM.
      if(next){assert.ok(view.receipt?.epoch>0,name+' missing committed Next canvas receipt');assert.equal(view.declaration.initId,original.init)
        assert.equal(view.layers.filter(l=>/^\d+$/.test(l.layer)&&l.visible&&l.rect[0]>0&&l.rect[1]>0).length,0,name+' Legacy still visibly painted')}
      const imageLayers=[view.canvas,...view.layers].filter(l=>l.visible&&l.rect[0]>0&&l.rect[1]>0).reduce((count,l)=>count+l.urlCount,0);
      if(name==='schale-main')assert.equal(imageLayers,3,'all 3 real Pic layers visible');
      if(name==='theme-showcase')assert.equal(imageLayers,1,'image-only actual exhibition Pic visible');
      view.screenshot=await shot(name+'-'+(legacyOnly?'legacy-baseline':next?'next':'legacy'));
      results.comparisons.push(view);
    }
    report.scenes.push(results);
    console.log('theme location captured',name,results.comparisons.map(x=>[x.next,x.primary,x.layers.length]));
  }
  async function clearMovementGate(){
    for(let i=0;i<100;i++){
      if(!(await state()).blocked)return;
      let action;
      for(const selector of ['[data-story-choice]:not([disabled])','[data-story-card-token]:not([aria-disabled="true"])','button[data-send]:not([disabled])']){
        if(await visible(selector)){action=selector;break}
      }
      if(action){await clickVisible(action);report.actions.push({kind:'story-advance',selector:action,inArea:(await state()).area})}
      else await new Promise(r=>setTimeout(r,250));
      await settle();
    }
    throw Error('welcome/scene story does not release movement through its visible controls');
  }
  async function travel(target){
    await clearMovementGate();
    const before=await state(),selector='[data-area="'+target+'"][data-ui-area-nav]';
    const available=await evaluate('(()=>{let e=document.querySelector('+JSON.stringify(selector)+');return e?{disabled:e.getAttribute("aria-disabled"),text:e.textContent,travel:__ui.game.getAreaTravelStatus('+JSON.stringify(target)+')}:null})()');
    if(!available||available.disabled==='true')throw Error('area not reachable by current navigation: '+JSON.stringify(available));
    await clickVisible(selector);
    await wait(async()=> (await state()).area===target,'real area travel not committed: '+target,8000);
    report.actions.push({kind:'area-travel',selector,before,after:await state(),route:available.travel});
    await settle();
  }
  async function previewLab(target){
    // Explicitly separate read-only sample from a real move; assert player state unchanged.
    const before=await state();await switchTo(true);await openLab();await clickVisible('.theme-lab [data-recipe-open]');
    await evaluate(`(()=>{const s=document.querySelector('.theme-lab [data-scene]');if(!s)throw Error('missing scene selector');s.value=${JSON.stringify(target)};s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await wait(()=>evaluate("!document.querySelector('.theme-lab [data-scene-preview]').hidden"),'scene sample hidden',5000);
    const sample=await evaluate(`(()=>{const e=document.querySelector('.theme-lab [data-scene-preview]');return {text:e.innerText,color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,image:getComputedStyle(e).backgroundImage,children:Array.from(e.querySelectorAll('*')).filter(c=>getComputedStyle(c).backgroundImage!=='none').map(x=>({image:getComputedStyle(x).backgroundImage.slice(0,200),opacity:getComputedStyle(x).opacity}))}})()`);
    const after=await state();assert.equal(after.init,before.init);assert.equal(after.area,before.area);
    report.previewScenes.push({target,mode:'lab-preview',before,after,sample,screenshot:await shot('lab-preview')});
    await closeLab();
  }
  try{
    if(!legacyOnly){
      await wait(()=>visible('.selector-shell #theme-palette-btn'),'selector palette missing');
      await openLab();
      report.selectorRecovery=await verifyThemeTransactions(api);
      for(const next of [true,false,true,false]){
        const mode=next?'next':'legacy';
        await clickVisible('.theme-lab [data-pipeline="'+mode+'"]');
        await settle();
        assert.deepEqual(await evaluate(`({
          active:__ui.nextTheme, painted:document.documentElement.hasAttribute('data-theme-next'),
          pressed:[...document.querySelectorAll('.theme-lab [data-pipeline][aria-pressed=true]')].map(b=>b.dataset.pipeline),
          disabled:!!document.querySelector('.theme-lab [data-pipeline]:disabled')
        })`),{active:next,painted:next,pressed:[mode],disabled:false},'selector lab switch to '+mode);
      }
      await closeLab();
    }
    await enterOffice(api);
    await wait(async()=> (await state()).area==='base:area:schale_main','office main area not started',8000);
    await clearMovementGate();
    if(!legacyOnly){
      await openLab();
      report.gameRecovery=await verifyThemeTransactions(api);
      await closeLab();
    }
    await compare('schale-main','base:area:schale_main');
    if(!legacyOnly){
      report.choiceInk=await evaluate(`[...document.querySelectorAll('.choice-card-title,.choice-option-text,.choice-option-locked,.choice-option-arrow')]
        .filter(el=>el.checkVisibility()).map(el=>{
          const host=el.closest('[data-next-host-id]');
          const receipt=__ui.themeSession.receipt(host),plan=receipt?.effectivePlan??receipt?.plan;
          const temp=document.createElement('span');
          temp.style.color=plan?.vars['--next-surface-'+el.dataset.nextInk+'-ink']||'';
          return {label:el.innerText,key:receipt?.control?.key,output:receipt?.hasOutput,expected:temp.style.color,actual:getComputedStyle(el).color};
        })`);
      assert.ok(report.choiceInk.some(row=>row.label==='选项'),'completed choice missing');
      for(const row of report.choiceInk){assert.ok(row.key&&row.output&&row.expected,'missing declared choice ink '+row.label);assert.equal(row.actual,row.expected,row.label);}
      report.controlInk=await verifyControlInk(api);
      await previewLab('base:area:theme_showcase');
    }
    await travel('base:area:schale_library');await clearMovementGate();await compare('schale-library','base:area:schale_library');
    await travel('base:area:schale_main');await travel('base:area:schale_rooftop');await clearMovementGate();await compare('schale-rooftop','base:area:schale_rooftop');
    // The exhibition is a different real Init, not another Area in the current office.
    try{
      await clickVisible('[data-topbar-action="world-lines"]');
      await clickVisible('[data-park-current-init]');
      await wait(async()=>!(await state()).init,'park did not release current Init',8000);
      // A parked overview intentionally stays open until the user returns to the graph.
      if(await visible('[data-selector-init-overview-back]'))await clickVisible('[data-selector-init-overview-back]');
      const init='base:init:theme_showcase',node='[data-init-select="'+init+'"]';
      await wait(()=>evaluate('!!document.querySelector('+JSON.stringify(node)+')'),'showcase missing in graph',8000);
      await evaluate('document.querySelector('+JSON.stringify(node)+').focus()');
      for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
      const purchase='[data-init-purchase="'+init+'"]';
      if(await visible(purchase))await clickVisible(purchase);
      await clickVisible('[data-init="'+init+'"]:not([data-init-confirm])');
      await clickVisible('[data-init="'+init+'"][data-init-confirm]');
      await wait(async()=> (await state()).area==='base:area:theme_showcase','exhibition area not actually entered',8000);
      report.actions.push({kind:'init-enter',init,after:await state()});
      await clearMovementGate();await compare('theme-showcase','base:area:theme_showcase');
    }catch(error){
      report.blockers.push({scene:'theme-showcase',error:String(error),state:await state(),page:await evaluate('document.body.innerText.slice(0,1400)')});
      console.error('Showcase real enter blocked:',String(error));
      // A blocked selector may make the recipe preview unavailable. This never fabricates a move.
      try{if(!legacyOnly)await previewLab('base:area:theme_showcase')}catch(e){report.blockers.push({scene:'theme-showcase-preview',error:String(e)})}
    }
    assert.ok(report.actions.some(a=>a.kind==='area-travel'),'no real movement performed');
    assert.ok(report.scenes.length>=3,'missing required Schale scenes');
    report.passed=report.scenes.length===4&&report.blockers.length===0;
    if(!report.passed) throw Error('Location comparison has blocked or incomplete scenes');
  }catch(error){
    report.error=String(error);report.page=await evaluate('document.body.innerText.slice(0,2600)').catch(()=>null);
    await shot('failure').catch(()=>null);throw error;
  }finally{
    report.final=await state().catch(()=>null);
    report.exceptions=watched.filter(row=>row.exceptionDetails).map(row=>row.exceptionDetails.exception?.description??row.exceptionDetails).slice(-12);
    await writeFile('.test-artifacts/theme-location-'+(legacyOnly?'legacy-baseline':'proof')+'.json',JSON.stringify(report,null,2));
    console.log('Theme locations',report.passed,report.scenes.map(s=>s.name),report.blockers);
  }
}
