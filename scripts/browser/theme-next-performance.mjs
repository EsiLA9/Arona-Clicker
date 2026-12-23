import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

function cssomCounter(){
  const counts={insertRule:0,deleteRule:0,replace:0,replaceSync:0,ruleSetProperty:0,ruleRemoveProperty:0};
  const restore=[];
  for(const [proto,names] of [[CSSStyleSheet.prototype,['insertRule','deleteRule','replace','replaceSync']],
    [CSSStyleDeclaration.prototype,['setProperty','removeProperty']]]){
    for(const name of names){
      const original=proto[name];if(typeof original!=='function')continue;
      proto[name]=function(...args){
        if(proto===CSSStyleSheet.prototype)counts[name]++;
        else if(this.parentRule)counts[name==='setProperty'?'ruleSetProperty':'ruleRemoveProperty']++;
        return original.apply(this,args);
      };
      restore.push(()=>{proto[name]=original});
    }
  }
  return ()=>{restore.reverse().forEach(fn=>fn());return counts};
}

// 0732: same live game/viewport, paused world ticks, two warm-ups then ten independent
// timings per action. Count real DOM mutations, not the number of calls to a builder.
// Full browser proof owns screenshot/scenario acceptance; this helper only measures.
export async function measureNextThemePerformance({evaluate,send,output='.test-artifacts/theme-next-performance.json'}) {
  const start=await evaluate(`(async()=>{
    const c=globalThis.__ui;
    if(!c?.nextTheme||!c.themeSession) throw Error('Performance requires the real Next game route');
    if(c.themeTool.panel?.isConnected)throw Error('Close the palette lab before timing the ordinary game scene');
    const recipe=(await import('/src/engine/theme-next/recipe-params.ts')).defaultRecipe;
    c.requestThemeRecipe(undefined);
    const wasRunning=c.game.running;
    if(wasRunning)c.commands.stop();
    globalThis.__perfTheme={wasRunning,recipe,
      frame:c.game.state.totalFrames,
      viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,ua:navigator.userAgent,init:c.game.state.activeInit,area:c.game.state.currentAreaId};
    return {wasRunning,frame:globalThis.__perfTheme.frame,viewport:globalThis.__perfTheme.viewport,dpr:devicePixelRatio,ua:navigator.userAgent,init:globalThis.__perfTheme.init,area:globalThis.__perfTheme.area};
  })()`);
  const actions=['initial','single','unchanged','switchToLegacy','switchToNext','localDeclaration'];
  const report={...start,productionRevision:process.env.ARONA_THEME_OWNERSHIP_BASELINE==='1'?'ff46c81a':process.env.ARONA_THEME_0746_BASELINE==='1'?'4a85a1a4':execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),warmup:2,trials:10,method:'commit + synchronous layout; next two animation frames; whole document MutationObserver and scoped CSSOM counters; hover color separately verified after transitions',actions:{}};
  const trial=async kind=>evaluate(`(async()=>{
    const c=globalThis.__ui,p=globalThis.__perfTheme,session=c.themeSession;
    const preset=color=>[{id:'perf-primary',color:{kind:'literal',hex:color},role:'primary'}];
    const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const draft=hex=>({presentation:{hosts:[{id:'header',localTheme:{reach:'self',roleColors:{primary:{kind:'literal',hex}}}}]}});
    if(${JSON.stringify(kind)}==='localDeclaration'){
      if(!c.nextTheme)c.requestThemePipeline(true);c.commands.setUserThemePreview(draft('#2a7b80'));c.refreshTheme();
    }else if(${JSON.stringify(kind)}==='initial'){
      if(!c.nextTheme)c.requestThemePipeline(true);
      session.stop();
    }else if(${JSON.stringify(kind)}==='single'){
      if(!c.nextTheme)c.requestThemePipeline(true);
      c.requestThemeRecipe(p.recipe,preset('#1977b8'));
    }else if(${JSON.stringify(kind)}==='unchanged'){
      if(!c.nextTheme)c.requestThemePipeline(true);
      c.requestThemeRecipe(undefined);
      c.refreshTheme();
    }else if(${JSON.stringify(kind)}==='switchToLegacy'){
      if(!c.nextTheme)c.requestThemePipeline(true);
    }else if(c.nextTheme)c.requestThemePipeline(false);
    // Discard setup mutations and settle layout before observation.
    document.body.getBoundingClientRect();await settle();
    const before={primary:getComputedStyle(document.documentElement).getPropertyValue('--ac-primary').trim(),
      focus:document.activeElement?.getAttribute('data-test-id')??document.activeElement?.id??document.activeElement?.tagName,
      frame:c.game.state.totalFrames};
    const records=[],observer=new MutationObserver(rows=>records.push(...rows));
    const detail=${JSON.stringify(kind)}==='unchanged';
    observer.observe(document.documentElement,{subtree:true,attributes:true,attributeOldValue:detail,childList:true,characterData:true});
    const {nextThemeSheetMetrics}=await import('/src/ui/presentation/next-theme-sheet.ts');
    const cssomBefore=nextThemeSheetMetrics(document);
    const cacheBefore={...session.cache.counts};
    const stopCssom=(${cssomCounter.toString()})();p.cssomStop=stopCssom;
    const work={...session.work};
    const t=performance.now();
    switch(${JSON.stringify(kind)}){
      case 'localDeclaration':c.commands.setUserThemePreview(draft('#af3159'));c.refreshTheme();break;
      case 'initial':session.refresh();break;
      case 'single':c.requestThemeRecipe(p.recipe,preset('#b85a9b'));break;
      case 'unchanged':c.refreshTheme();break;
      case 'switchToLegacy':c.requestThemePipeline(false);break;
      case 'switchToNext':c.requestThemePipeline(true);break;
    }
    // Force layout on the real game root; this read is browser instrumentation, not a solver input.
    const layoutStart=performance.now();document.body.getBoundingClientRect();const layoutMs=performance.now()-layoutStart,commitMs=performance.now()-t;
    await settle();const frameMs=performance.now()-t;
    records.push(...observer.takeRecords());observer.disconnect();
    const cssomWrites=stopCssom();delete p.cssomStop;
    const cacheAfter={...session.cache.counts};
    const counts={attributes:0,rootAttributes:0,rootStyle:0,added:0,removed:0,childLists:0,text:0};
    const attributeKinds={};
    const countTree=node=>1+(node.querySelectorAll?.('*').length??0);
    for(const row of records){
      if(row.type==='attributes'){
        counts.attributes++;if(row.target===document.documentElement){counts.rootAttributes++;if(row.attributeName==='style')counts.rootStyle++;}
        if(detail){const target=row.target, label=(target.id?'#'+target.id:target.getAttribute('data-theme-host-id')||target.tagName)+':'+row.attributeName;
          const item=attributeKinds[label]??=( {count:0,finalMatchesOld:0} );
          item.count++;if(target.getAttribute(row.attributeName)===row.oldValue)item.finalMatchesOld++;}
      }
      else if(row.type==='childList'){counts.childLists++;for(const n of row.addedNodes)counts.added+=countTree(n);for(const n of row.removedNodes)counts.removed+=countTree(n);}
      else counts.text++;
    }
    const localTarget=document.querySelector('[data-next-host-id="header"],[data-theme-host-id="header"]');
    const localPlan=localTarget&&session.receipt(localTarget)?.plan;
    const receipt=session.receipt(document.documentElement);
    const plan=receipt?.plan;
    const snapshot={pipeline:c.nextTheme?'Next':'Legacy',epoch:receipt?.epoch??null,inputRevision:receipt?.inputRevision??null,planCount:receipt?.planCount??0,
      sample:plan?{key:plan.key,primary:plan.vars['--ac-primary'],ink:plan.vars['--next-surface-body-ink']}:null,
      primary:getComputedStyle(document.documentElement).getPropertyValue('--ac-primary').trim(),
      frame:c.game.state.totalFrames};
    counts.debug=records.filter(row=>row.target===c.root&&row.attributeName==='data-ui-refresh-theme').length;
    counts.visual=records.length-counts.debug;
    counts.concurrentBehavior=records.filter(row=>row.target===c.root&&String(row.attributeName).startsWith('data-ui-refresh-behavior')).length;
    counts.themeWrites=records.filter(row=>row.type==='attributes'&&(String(row.attributeName).startsWith('data-next-')||row.attributeName==='style')||row.type==='childList'&&[...row.addedNodes,...row.removedNodes].some(n=>n instanceof Element&&n.matches('[data-next-decoration]'))).length;
    for(const key in work)work[key]=session.work[key]-work[key];
    return {commitMs,layoutMs,frameMs,counts,localTarget:localPlan?.vars['--ac-primary'],attributeKinds,work,cacheBefore,cacheAfter,cssomWrites,cssomBefore,cssomAfter:nextThemeSheetMetrics(document),before,after:snapshot,viewport:[innerWidth,innerHeight]};
  })()`);
  const stats=values=>{const sorted=[...values].sort((a,b)=>a-b);return {median:(sorted[4]+sorted[5])/2,p95:sorted[Math.ceil(sorted.length*.95)-1],worst:sorted.at(-1)};};
  try{
    for(const kind of actions){
      const rows=[],concurrent=[];
      for(let i=0;i<24&&rows.length<10;i++){
        const row=await trial(kind);
        if(i>=2)(row.counts.concurrentBehavior?concurrent:rows).push(row);
      }
      report.actions[kind]={rows,concurrent,commitMs:stats(rows.map(r=>r.commitMs)),layoutMs:stats(rows.map(r=>r.layoutMs)),frameMs:stats(rows.map(r=>r.frameMs)),
        counts:Object.fromEntries(Object.keys(rows[0].counts).map(k=>[k,stats(rows.map(r=>r.counts[k]))]))};
      assert.equal(rows.length,10,'ten isolated performance trials required');
      if(kind==='unchanged')for(const row of concurrent){
        // A real story/behavior update may change its own DOM. Keep the sample
        // but do not count it as theme latency or permit theme writes in it.
        assert.equal(row.counts.themeWrites,0,'theme mutated during concurrent business event');
        assert.ok(Object.values(row.cssomWrites).every(x=>x===0),'theme CSSOM mutated during business event');
        assert.equal(row.work.committed,0,'theme committed amid an otherwise unchanged refresh');
      }
      for(const row of rows){
        assert.equal(row.before.frame,start.frame,'world frame moved during controlled performance run');
        assert.equal(row.after.frame,start.frame);
        assert.deepEqual(row.viewport,start.viewport);
        if(kind==='initial'||kind==='switchToNext')assert.equal(row.cacheAfter.roots-row.cacheBefore.roots,1,'ordinary mounted scene must derive one root scheme');
        if(kind==='single')assert.ok(row.cacheAfter.roots-row.cacheBefore.roots<=1,'one changed input must not derive root per control');
        if(kind==='unchanged'){assert.equal(row.cacheAfter.roots,row.cacheBefore.roots,'idle refresh derived root again');assert.equal(row.counts.visual,0,JSON.stringify(row.attributeKinds));assert.ok(Object.values(row.cssomWrites).every(x=>x===0),'unchanged CSSOM rewrites');}
        if(kind==='localDeclaration'){assert.equal(row.localTarget,'rgba(175, 49, 89, 1)','local draft must visibly reach real header');if(process.env.ARONA_THEME_0746_BASELINE!=='1')assert.equal(row.work.full,0,'known local draft scanned full tree');}
        if(kind==='unchanged'&&process.env.ARONA_THEME_0746_BASELINE!=='1'){for(const field of ['full','scanned','registered','visited','writerCalls'])assert.equal(row.work[field],0,'idle '+field);}
        if(kind==='single')assert.notEqual(row.before.primary,row.after.primary,'single color change did not reach root');
        if(kind==='switchToLegacy')assert.equal(row.after.pipeline,'Legacy');
        else {assert.equal(row.after.pipeline,'Next');assert.ok(row.after.planCount>0,'Next did not commit plans');}
      }
      console.log('Next performance',kind,report.actions[kind].commitMs,report.actions[kind].counts);
    }
    await evaluate('(()=>{__ui.commands.setUserThemePreview(null);__ui.refreshTheme()})()');
    // Alternate between real sibling buttons. Include the browser dispatch and
    // layout in elapsed time, but keep it separate from synchronous commit times.
    const targets=await evaluate(`['#theme-palette-btn','#runtime-editor-launch','[data-service="settings"]','#world-editor-launch']
      .map(s=>document.querySelector(s)).filter(el=>el&&el.checkVisibility()&&el.getBoundingClientRect().width>0)
      .map(el=>{const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})`);
    assert.ok(targets.length>=2,'two visible toolbar controls required');
    await evaluate("import('/src/ui/presentation/next-theme-sheet.ts').then(m=>{globalThis.__perfThemeMetrics=m.nextThemeSheetMetrics})");
    const hover=[],concurrent=[];
    for(let i=0;i<24&&hover.length<10;i++){
      const point=targets[i%2];
      await evaluate(`(()=>{
        const p=__perfTheme,c=__ui;
        p.before={...c.themeSession.work};p.records=[];
        p.unrelated=['[data-service="settings"]','#world-editor-launch','#runtime-editor-launch','#theme-palette-btn'].map(s=>document.querySelector(s)).find(el=>el&&el.checkVisibility()&&!el.matches(':hover')&&!el.contains(document.elementFromPoint(${point.x},${point.y})))??null;
        const ink=e=>e?{color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,edge:getComputedStyle(e).borderTopColor}:null;
        p.unrelatedBefore=ink(p.unrelated);
        p.sheetBefore=globalThis.__perfThemeMetrics?.(document);
        p.cacheBefore={...c.themeSession.cache.counts};p.cssomStop=(${cssomCounter.toString()})();
        p.observer=new MutationObserver(rows=>p.records.push(...rows));
        p.observer.observe(c.root,{subtree:true,childList:true,attributes:true});
        p.start=performance.now();
      })()`);
      await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
      const row=await evaluate(`(async()=>{
        const p=__perfTheme,c=__ui;
        const from=performance.now();document.body.getBoundingClientRect();const layoutMs=performance.now()-from,dispatchMs=performance.now()-p.start;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const elapsed=performance.now()-p.start;
        p.records.push(...p.observer.takeRecords());p.observer.disconnect();
        const el=document.elementFromPoint(${point.x},${point.y}).closest('[data-theme-host-id]');
        const work={...c.themeSession.work};
        const sheetAfter=globalThis.__perfThemeMetrics(document);
        const cssomWrites=p.cssomStop();delete p.cssomStop;
        const cacheAfter={...c.themeSession.cache.counts};
        const unrelatedWrites=p.unrelated?p.records.filter(r=>r.target===p.unrelated||p.unrelated.contains(r.target)).length:0;
        await new Promise(r=>setTimeout(r,350));
        const receipt=el&&c.themeSession.receipt(el),plan=receipt?.effectivePlan??receipt?.plan;
        const expected=k=>{const a=document.createElement('i');a.style.color=plan?.vars[k]||'';return a.style.color};
        const child=el?.querySelector('[data-next-ink=body]'),icon=el?.querySelector('[data-next-ink=icon]');
        const path=icon?.querySelector('path');
        const unrelated=p.unrelated?{color:getComputedStyle(p.unrelated).color,background:getComputedStyle(p.unrelated).backgroundColor,edge:getComputedStyle(p.unrelated).borderTopColor}:null;
        for(const k in work)work[k]-=p.before[k];
        return {elapsed,dispatchMs,layoutMs,work,state:receipt?.currentState??el?.dataset.nextSurfaceState,hit:!!el?.matches(':hover'),receiptState:plan?.attrs?.['data-next-surface-state'],
          expectedBody:expected('--next-surface-body-ink'),actualBody:child?getComputedStyle(child).color:null,
          expectedIcon:expected('--next-surface-icon-ink'),actualIcon:path?getComputedStyle(path).fill:null,unrelatedWrites,
          unrelatedBefore:p.unrelatedBefore,unrelatedAfter:unrelated,sheetBefore:p.sheetBefore,sheetAfter,cacheBefore:p.cacheBefore,cacheAfter,cssomWrites,
          attributes:p.records.filter(r=>r.type==='attributes').length,
          structural:p.records.filter(r=>r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(
            n=>n instanceof Element&&!n.matches('[data-next-decoration]'))).map(r=>r.target.id||r.target.className||r.target.tagName),
          nodes:p.records.filter(r=>r.type==='childList').length,
          total:c.themeSession.receipt(document.documentElement).planCount};
      })()`);
      if(i>=2)(row.structural.length?concurrent:hover).push(row);
    }
    report.actions.hover={rows:hover,concurrent,elapsed:stats(hover.map(r=>r.elapsed)),dispatchMs:stats(hover.map(r=>r.dispatchMs)),layoutMs:stats(hover.map(r=>r.layoutMs))};
    assert.equal(hover.length,10,'need ten isolated hover samples');
    for(const row of hover){
      assert.ok(row.hit,'pointer missed control');
      assert.ok(row.state==='hover'||row.receiptState==='hover',JSON.stringify(row));
      if(row.expectedBody && row.actualBody)assert.equal(row.actualBody,row.expectedBody,'hover body paint differs from receipt');
      if(row.expectedIcon && row.actualIcon && row.actualIcon!=='none')assert.equal(row.actualIcon,row.expectedIcon,'hover SVG fill differs from receipt');
      assert.ok(row.expectedBody||row.expectedIcon,'hover lacks expected receipt');
      assert.ok(row.work.full===0&&row.work.visited<row.total,JSON.stringify(row));
      assert.equal(row.cacheAfter.roots,row.cacheBefore.roots,'hover recomputed root color');
      assert.equal(row.unrelatedWrites,0,'hover changed unrelated toolbar control');
      assert.deepEqual(row.unrelatedAfter,row.unrelatedBefore,'hover changed unrelated toolbar computed color');
    }
    report.passed=true;
    return report;
  }catch(error){
    report.passed=false;report.error=String(error);
    throw error;
  }finally{
    await evaluate(`(async()=>{
      const c=globalThis.__ui,p=globalThis.__perfTheme;
      c.commands.setUserThemePreview(null);
      p.cssomStop?.();delete p.cssomStop;
      if(!c.nextTheme)c.requestThemePipeline(true);
      c.requestThemeRecipe(undefined);
      if(p.wasRunning)c.commands.start();
      delete globalThis.__perfTheme;delete globalThis.__perfThemeMetrics;
    })()`);
    await writeFile(output,JSON.stringify(report,null,2));
  }
}
