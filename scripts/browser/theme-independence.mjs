import { enterOffice } from './editor-theme-proof.mjs';
import assert from 'node:assert/strict';
import { writeFile, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { runStoryReplayRouteProof } from './story-replay-route-proof.mjs';

function install(cold) {
  let armed=cold, scene='cold', phase='startup', nextId=0;
  const calls=[], starts=[], transactions=[], instances=new WeakMap();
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
          transactions.push({scene,phase,method,id:candidates.get(candidate),count:plans.length,
            keys:plans.map(plan=>plan.key)});
          return result;
        };
      }
    },
    snapshot:()=>({armed,starts,calls,transactions}),
  };
  if (!cold) guard.block=value=>{armed=value;};
  Object.defineProperty(globalThis,'__themeGuard',{value:Object.freeze(guard)});
}

export const bootstrap=mode=>'('+install+')('+(mode!=='control')+')';

async function controls({evaluate,clickVisible}) {
  const hits=await evaluate(`(async()=>{
    const {deriveThemeTokens:alias}=await import('/src/arona-clicker/services/progression/color-system.ts');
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
  const report={mode,revision,entry:'/game',completed:[],missing:[...scenes],evidence:{},passed:false};
  const snapshot=()=>evaluate('__themeGuard.snapshot()');
  try {
    if (mode!=='baseline') report.staticPaths=JSON.parse(await readFile('.test-artifacts/theme-static.json','utf8')).paths;
    await wait(()=>evaluate("globalThis.__themeGuard && (__themeGuard.snapshot().calls.length || (globalThis.__ui && !document.querySelector('#startup-shell')) || document.querySelector('#startup-shell')?.dataset.state==='error')"),'guard or UI startup missing');
    const state=await snapshot();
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
    await wait(()=>exists(selector),'missing '+name+' '+selector,5000);
    const rows=await evaluate(`Array.from(document.querySelectorAll(${JSON.stringify(selector)}))
      .filter(el=>el.checkVisibility({visibilityProperty:true,opacityProperty:true}) && el.getBoundingClientRect().width>0)
      .map(el=>{
        const style=getComputedStyle(el);
        return {text:(el.innerText||el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,64),
          instance:el.dataset.uiSpotCard||el.dataset.workspaceColumn||el.dataset.themeInstanceId,
          host:el.dataset.themeHostId,colors:[style.color,style.backgroundColor,style.borderTopColor]};
      }).slice(0,${count})`);
    report.evidence[name]=rows;
    assert.equal(rows.length,count,name);
    for (const row of rows) {
      assert.ok(row.text && row.colors.every(value=>/^(?:rgba?|color|oklch|oklab)\(/.test(value)),name+' empty content or color');
    }
    if (count>1) assert.equal(new Set(rows.map(r=>r.instance).filter(Boolean)).size,count);
    if (!control) {
      const state=await evaluate('__themeGuard.snapshot()');
      assert.equal(state.calls.length,0);
      const events=state.transactions.filter(e=>e.scene===name);
      const keys=events.filter(e=>e.method==='commit' && e.id && e.count>0 &&
        events.some(p=>p.method==='prepare' && p.id===e.id && p.count===e.count)).flatMap(e=>e.keys);
      assert.ok(keys.length>=count && keys.every(k=>k?.instanceId && k.viewId && k.hostId),name+' missing committed plans');
      for (const row of rows) assert.ok(keys.some(k=>(!row.host || row.host===k.hostId) &&
        (!row.instance || k.instanceId===row.instance)),name+' missing instance');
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
  const primary=()=>evaluate("getComputedStyle(document.documentElement).getPropertyValue('--ac-primary')");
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
  assert.ok(await evaluate(`(()=>{
    const sample=document.querySelector('[data-samples] article:last-child');
    const slider=document.querySelector('.theme-lab input[type=range]');
    slider.value='0.87';
    slider.dispatchEvent(new Event('input',{bubbles:true}));
    return sample.style.background!==document.querySelector('[data-samples] article:last-child').style.background;
  })()`));
  await check('recipe','[data-samples] article:last-child');
  await stage('restore');
  await click('.theme-lab [data-close]');
  assert.equal(await primary(),original);
  await check('restore','[data-ui-spot-card]');
  await stage('character');
  await runStoryReplayRouteProof({...api,onCharacter:async()=>{
    await evaluate("replayProof.game.mutations.acquireCharacter('Hoshino','story');replayProof.ctrl.openCharacterWorkspace('Hoshino');replayProof.ctrl.render()");
    await check('character','.char-panel h3');
    await click('[data-character-workspace-leave]');
    await stage('replay');
  },onReplay:()=>check('replay','[data-story-replay-id]')});
  await stage('destroy');
  await evaluate('replayProof.ctrl.destroy(); replayProof.game.dispose()');
  assert.equal(await exists('.theme-lab'),false);
  report.completed.push(report.missing.shift());
}
