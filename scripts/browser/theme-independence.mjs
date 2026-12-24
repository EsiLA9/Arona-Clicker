import { enterOffice, verifyRecipePreview } from './editor-theme-proof.mjs';
import assert from 'node:assert/strict';
import { writeFile, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { runStoryReplayRouteProof } from './story-replay-route-proof.mjs';

function install(cold) {
  let armed=cold, scene='cold', phase='startup', nextId=0;
  const calls=[], starts=[], transactions=[], instances=new WeakMap(), lastPlan=new WeakMap();
  const guard={
    start(next) { starts.push(next); return next; },
    stage(name,step) { scene=name; phase=step; },
    hit(symbol,receiver) {
      if (!armed) return;
      const error=Error('Legacy visual call: '+symbol);
      if (receiver && !instances.has(receiver)) instances.set(receiver,++nextId);
      calls.push({symbol,scene,phase,instance:receiver ? instances.get(receiver) : scene, stack:error.stack});
      throw error;
    },
    observe(prototype) {
      const candidates=new WeakMap();
      for (const method of ['prepare','commit']) {
        const original=prototype[method];
        prototype[method]=function(...args) {
          const result=original.apply(this,args);
          const candidate=method==='prepare'?result:args[0];
          if (method==='prepare') candidates.set(candidate,++nextId);
          const plans=Array.from(candidate.plans?.values() ?? []);
          if(method==='commit' && result===true)for(const [host,plan] of candidate.plans)lastPlan.set(host,{transaction:candidates.get(candidate),epoch:candidate.epoch,key:plan.key});
          transactions.push({scene,phase,method,id:candidates.get(candidate),count:plans.length,
            keys:plans.map(plan=>plan.key)});
          return result;
        };
      }
    },
    receipt(el){
      const session=(globalThis.replayProof?.ctrl??globalThis.__ui)?.themeSession;
      const chain=[];
      for(let node=el;node;node=node.parentElement){
        const live=session?.receipt(node);
        if(!live?.control)continue;
        const written=lastPlan.get(node);
        chain.push({direct:node===el,key:live.control.key,epoch:live.epoch,intent:live.intent,hasOutput:live.hasOutput,
          planKey:live.plan?.key??null,transaction:written?.transaction??null,writeEpoch:written?.epoch??null,
          generic:node.hasAttribute('data-next-surface'),vars:Object.keys(live.plan?.vars??{}),styles:Object.keys(live.plan?.styles??{})});
      }
      // The actual registered container and the CSS writer are different
      // evidence. A structural host does not borrow its ancestor's receipt.
      return {exact:chain[0]?.direct?chain[0]:null,containing:chain[0]??null,writer:chain.find(row=>row.hasOutput)??null};
    },
    snapshot:()=>({armed,starts,calls,transactions}),
  };
  if (!cold) guard.block=value=>{armed=value;};
  Object.defineProperty(globalThis,'__themeGuard',{value:Object.freeze(guard)});
}

export const bootstrap=mode=>'('+install+')('+(mode!=='control')+')';

async function controls({evaluate,clickVisible}) {
  const hits=await evaluate(`(async()=>{
    const {deriveThemeTokens:alias}=await import('/src/arona-clicker/services/presentation/legacy-theme-rules.ts');
    const {ColorSystem}=await import('/src/arona-clicker/services/index.ts');
    const cached=ColorSystem.prototype.runtimeTheme.bind(__ui.game.colorSystem);
    const results=[];
    for (const [name,call] of [
      ['direct',()=>alias('#123456')],
      ['barrel',cached],
      ['dynamic',async()=> (await import('/src/ui/presentation/theme-tree.ts')).buildThemeVars('#123456')],
      ['component',()=>__ui.refreshTheme()],
    ]) {
      __themeGuard.stage(name,'negative');
      __themeGuard.block(true);
      const before=__themeGuard.snapshot().calls.length;
      try { await call(); } catch {}
      finally { __themeGuard.block(false); }
      results.push(__themeGuard.snapshot().calls.slice(before));
    }
    __ui.refreshTheme();
    return results;
  })()`);
  assert.deepEqual(hits.slice(0,3).map(rows=>rows.map(r=>r.symbol)),[['deriveThemeTokens'],['ColorSystem.runtimeTheme'],['buildThemeVars']]);
  assert.ok(hits[3].some(row=>row.stack.includes('controller-theme.ts')));
  await clickVisible('#theme-palette-btn');
  await clickVisible('[data-theme-lab]');
  for (const next of [true,false]) {
    await clickVisible('.theme-lab [data-pipeline="'+(next?'next':'legacy')+'"]');
    assert.equal(await evaluate("__ui.nextTheme && document.documentElement.hasAttribute('data-theme-next')"),next);
  }
  await clickVisible('.theme-lab [data-close]');
  assert.equal(await evaluate('__themeGuard.snapshot().armed'),false);
}

const scenes=['cold','selector','columns','overlay','cards','editor','recipe','restore','character','replay','destroy'];
export async function run(mode,api) {
  const {evaluate,send,wait,watched}=api;
  const control=mode==='control';
  const revision=execFileSync('git',['rev-parse',mode==='baseline'?'31bdf0fa':'HEAD'],{encoding:'utf8'}).trim();
  const report={mode,revision,entry:'/game',fixtures:{cold:'real installed packs',character:'real runtime with cloned Base plus isolated replay definition',replay:'real replay directory/calendar/route; added one deterministic entry only'},completed:[],missing:[...scenes],evidence:{},passed:false};
  const snapshot=()=>evaluate('__themeGuard.snapshot()');
  try {
    if (mode!=='baseline') report.staticPaths=JSON.parse(await readFile('.test-artifacts/theme-static.json','utf8')).paths;
    await wait(()=>evaluate("globalThis.__themeGuard && (__themeGuard.snapshot().calls.length || (globalThis.__ui && !document.querySelector('#startup-shell')) || document.querySelector('#startup-shell')?.dataset.state==='error')"),'guard or UI startup missing');
    const state=await snapshot();
    if(mode==='baseline'){
      const first=state.calls[0];
      assert.equal(first?.symbol,'ColorSystem.selectorBaseTheme','expected historical cold-start dependency');
      assert.match(first.stack,/Legacy visual call/);
      report.expectedBlock=first;report.passed=true;
      return;
    }
    if (state.calls.length) throw Error(state.calls[0].stack);
    assert.deepEqual(state.starts,[!control],'controller startup selection');
    report.packs=await evaluate('[...__ui.host.packs.getRunningPackSources()].map(row=>[row.modName,row.version])');
    assert.ok(report.packs.length);
    if (control) {
      await exercise(api,report);
      assert.equal(report.missing.length,0);
    } else {
      await exercise(api,report);
      const final=await snapshot();
      assert.ok(final.armed && final.starts.every(Boolean));
      assert.equal(final.calls.length,0);
      assert.equal(report.missing.length,0);
      assert.equal(report.staticPaths.length,0);
    }
    assert.equal(watched.filter(row=>row.exceptionDetails).length,0);
    report.passed=true;
  } catch (error) {
    report.error=String(error);
    report.page=await evaluate('document.body.innerText.slice(0,2200)').catch(()=>null);
    const hits=await snapshot().catch(()=>({calls:[]}));
    if(hits.calls.length)console.error(hits.calls[0].stack);
    report.browserErrors=watched.filter(x=>x.exceptionDetails||x.entry?.level==='error').slice(-10);
    console.error(report.page?.slice(0,650));
    throw error;
  } finally {
    report.runtime=await snapshot().catch(error=>({error:String(error)}));
    const base='.test-artifacts/theme-'+mode;
    const screenshot=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(base+'.png',Buffer.from(screenshot.data,'base64'));
    await writeFile(base+'.json',JSON.stringify(report,null,2));
    console.log(base,report.passed,report.missing);
  }
}

async function exercise(api,report) {
  const {evaluate,clickVisible:click,wait}=api;
  const control=report.mode==='control';
  const stage=name=>{ console.log('scene',name);return evaluate('__themeGuard.stage('+JSON.stringify(name)+',"interaction")'); };
  const exists=selector=>evaluate('!!document.querySelector('+JSON.stringify(selector)+')');
  async function check(name,selector,count=1) {
    const rows=await wait(async()=>{const visible=await evaluate(`Array.from(document.querySelectorAll(${JSON.stringify(selector)}))
      .filter(el=>el.checkVisibility({visibilityProperty:true,opacityProperty:true}) && el.getBoundingClientRect().width>0)
      .map(el=>{
        const style=getComputedStyle(el);
        return {text:(el.innerText||el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,64),
          instance:el.dataset.uiSpotCard||el.dataset.workspaceColumn||el.dataset.themeInstanceId,
          host:el.dataset.themeHostId??el.dataset.nextHostId,slot:el.hasAttribute('data-workspace-column'),generic:el.hasAttribute('data-next-surface'),
          receipt:__themeGuard.receipt(el),colors:[style.color,style.backgroundColor,style.borderTopColor]};
      }).slice(0,${count})`);return visible.length===count?visible:false;},'missing visible '+name+' '+selector,6500);
    report.evidence[name]=rows;
    assert.equal(rows.length,count,name);
    for (const row of rows) {
      assert.ok(row.text && row.colors.every(value=>/^(?:rgba?|color|oklch|oklab)\(/.test(value)),name+' empty content or color');
    }
    if (count>1) assert.equal(new Set(rows.map(r=>r.instance).filter(Boolean)).size,count);
    if (!control) {
      const state=await evaluate('__themeGuard.snapshot()');
      assert.equal(state.calls.length,0);
      // A paint can be correctly retained across a focus-only event. Tie the visible element
      // to its actual committed host, not an unrelated transaction in the same time window.
      for (const row of rows) {
        const {exact,containing,writer}=row.receipt;
        assert.ok(containing?.key?.viewId&&containing.key.instanceId&&containing.key.hostId&&containing.epoch>0,name+' lacks live registered context');
        if(row.host){assert.ok(exact,name+' marked host lacks direct registration');assert.equal(exact.key.hostId,row.host,name+' wrong direct registration');}
        if(exact&&!exact.hasOutput){
          assert.equal(exact.planKey,null,name+' no-output host has a plan');assert.equal(exact.generic,false,name+' no-output host retained generic paint marker');
        }
        if(row.slot){
          assert.equal(row.generic,false,'column slot must not become another surface');
          assert.equal(row.colors[1],'rgba(0, 0, 0, 0)','column slot gained a bottom plate');
        }
        assert.ok(writer?.hasOutput&&writer.transaction&&writer.planKey,name+' lacks actual writer on its physical path');
        assert.deepEqual(writer.planKey,writer.key,name+' writer belongs to a different instance');
        assert.ok(state.transactions.some(t=>t.id===writer.transaction&&t.method==='prepare'),name+' lacks prepared writer output');
        assert.ok(state.transactions.some(t=>t.id===writer.transaction&&t.method==='commit'&&t.keys.some(k=>k.viewId===writer.key.viewId&&k.hostId===writer.key.hostId&&k.instanceId===writer.key.instanceId)),name+' lacks committed writer output');
      }
      if(count>1)assert.equal(new Set(rows.map(r=>JSON.stringify(r.receipt.containing.key))).size,count,name+' merged live instances');
    }
    if(['selector','columns','cards','editor','recipe','character','replay'].includes(name)){
      const shot=await api.send('Page.captureScreenshot',{format:'png'});
      await writeFile('.test-artifacts/theme-'+report.mode+'-'+name+'.png',Buffer.from(shot.data,'base64'));
    }
    report.completed.push(name);
    assert.equal(report.missing.shift(),name);
  }
  await check('cold','#app');
  await stage('selector');
  const office='[data-init-select="base:init:schale_office"]';
  await evaluate('document.querySelector('+JSON.stringify(office)+').focus()');
  await check('selector',office);
  await stage('columns');
  await enterOffice(api);
  await check('columns','[data-workspace-column]',3);
  if (control) await controls(api);
  await stage('overlay');
  await click('#theme-palette-btn');
  await check('overlay','[data-theme-float]');
  await click('[data-theme-float-close]');
  await stage('cards');
  await click('[data-column-action="tools:enh"]');
  await click('[data-column-action="tools:spot"]');
  await check('cards','[data-ui-spot-card]',2);
  await stage('editor');
  const primary=()=>evaluate("(()=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--ac-primary').trim();return c.fillStyle;})()");
  const original=await primary();
  await click('#world-editor-launch');
  const back='[data-editor-workspace-action="back"]';
  if (!await exists(back)) await click('[data-editor-workspace-action="mode"]');
  await click('[data-editor-workspace-action="theme"]');
  await click('[data-open-user-theme]');
  await wait(()=>exists('[data-editor-workspace-theme]'),'no editor modal',5000);
  await evaluate(`(()=>{
    const input=document.querySelector('[data-user-theme-token="primary"]');
    if (!input || input.disabled) throw Error('no editable primary');
    input.value='#a32267';
    for(const type of ['input','change']) input.dispatchEvent(new Event(type,{bubbles:true}));
  })()`);
  await wait(async()=> (await primary()).trim()==='#a32267','preview not applied',5000);
  await check('editor','[data-user-theme-session]');
  await click('[data-editor-workspace-theme] .modal-close');
  await click(back);
  await stage('recipe');
  if (!await exists('[data-theme-float].open')) await click('#theme-palette-btn');
  await click('[data-theme-lab]');
  await click('.theme-lab [data-recipe-open]');
  const recipe=await verifyRecipePreview(api,!control);
  await check('recipe','.theme-lab');
  report.evidence.recipePreview=recipe.report;
  await stage('restore');
  await recipe.restore();
  assert.equal(await primary(),original);
  await check('restore','[data-ui-spot-card]');
  await stage('character');
  await runStoryReplayRouteProof({...api,crossInit:true,onCharacter:async()=>{
    await evaluate("replayProof.game.mutations.acquireCharacter('Hoshino','story');replayProof.ctrl.openCharacterWorkspace('Hoshino');replayProof.ctrl.render()");
    await check('character','.char-panel h3');
    await click('[data-character-workspace-leave]');
    await stage('replay');
  },onReplay:async()=>{
    await check('replay','[data-story-replay-id]');
    const state=await evaluate(`(()=>{const {ctrl,game}=replayProof;return {player:game.state.activeInit,playerArea:game.state.currentAreaId,context:ctrl.panelState.storyReplay.context, display:${control?'null':'ctrl.themeSession.readScene().display'}}})()`);
    assert.equal(state.player,'base:init:schale_office');assert.notEqual(state.playerArea,'base:area:millennium_canteen');
    assert.deepEqual(state.context,{type:'area',areaId:'base:area:millennium_canteen'});
    if(!control){assert.equal(state.display.initId,'base:init:millennium');assert.equal(state.display.areaId,'base:area:millennium_canteen');}
    report.evidence.replaySource=state;
  }});
  await stage('destroy');
  report.evidence.destroy=await evaluate(`(()=>{
    const session=replayProof.ctrl.themeSession;
    const epoch=session.receipt(document.documentElement)?.epoch??null;
    replayProof.ctrl.destroy();replayProof.game.dispose();
    let lateRejected=false;try{session.refresh();}catch{lateRejected=true;}
    return {epoch,remaining:document.querySelectorAll('[data-next-decoration],[data-next-surface]').length,
      receiptCleared:!session.receipt(document.documentElement),pipelineReleased:!document.documentElement.hasAttribute('data-theme-next'),lateRejected};
  })()`);
  assert.ok(control||report.evidence.destroy.epoch>0);
  assert.equal(report.evidence.destroy.remaining,0);
  assert.ok(report.evidence.destroy.receiptCleared && report.evidence.destroy.pipelineReleased && report.evidence.destroy.lateRejected);
  assert.equal(await exists('.theme-lab'),false);
  report.completed.push(report.missing.shift());
}
