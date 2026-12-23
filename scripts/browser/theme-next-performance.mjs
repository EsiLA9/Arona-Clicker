import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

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
      viewport:[innerWidth,innerHeight],init:c.game.state.activeInit,area:c.game.state.currentAreaId};
    return {wasRunning,frame:globalThis.__perfTheme.frame,viewport:globalThis.__perfTheme.viewport,init:globalThis.__perfTheme.init,area:globalThis.__perfTheme.area};
  })()`);
  const actions=['initial','single','unchanged','switchToLegacy','switchToNext'];
  const report={...start,warmup:2,trials:10,method:'commit + synchronous layout; next two animation frames; whole document subtree MutationObserver',actions:{}};
  const trial=async kind=>evaluate(`(async()=>{
    const c=globalThis.__ui,p=globalThis.__perfTheme,session=c.themeSession;
    const preset=color=>[{id:'perf-primary',color:{kind:'literal',hex:color},role:'primary'}];
    const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(${JSON.stringify(kind)}==='initial'){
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
    const before={primary:document.documentElement.style.getPropertyValue('--ac-primary'),
      focus:document.activeElement?.getAttribute('data-test-id')??document.activeElement?.id??document.activeElement?.tagName,
      frame:c.game.state.totalFrames};
    const records=[],observer=new MutationObserver(rows=>records.push(...rows));
    const detail=${JSON.stringify(kind)}==='unchanged';
    observer.observe(document.documentElement,{subtree:true,attributes:true,attributeOldValue:detail,childList:true,characterData:true});
    const work={...session.work};
    const t=performance.now();
    switch(${JSON.stringify(kind)}){
      case 'initial':session.refresh();break;
      case 'single':c.requestThemeRecipe(p.recipe,preset('#b85a9b'));break;
      case 'unchanged':c.refreshTheme();break;
      case 'switchToLegacy':c.requestThemePipeline(false);break;
      case 'switchToNext':c.requestThemePipeline(true);break;
    }
    // Force layout on the real game root; this read is browser instrumentation, not a solver input.
    document.body.getBoundingClientRect();const commitMs=performance.now()-t;
    await settle();const frameMs=performance.now()-t;
    records.push(...observer.takeRecords());observer.disconnect();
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
    const receipt=session.receipt(document.documentElement);
    const plan=receipt?.plan;
    const snapshot={pipeline:c.nextTheme?'Next':'Legacy',epoch:receipt?.epoch??null,inputRevision:receipt?.inputRevision??null,planCount:receipt?.planCount??0,
      sample:plan?{key:plan.key,primary:plan.vars['--ac-primary'],ink:plan.vars['--next-surface-body-ink']}:null,
      primary:document.documentElement.style.getPropertyValue('--ac-primary'),
      frame:c.game.state.totalFrames};
    counts.debug=records.filter(row=>row.target===c.root&&row.attributeName==='data-ui-refresh-theme').length;
    counts.visual=records.length-counts.debug;
    for(const key in work)work[key]=session.work[key]-work[key];
    return {commitMs,frameMs,counts,attributeKinds,work,before,after:snapshot,viewport:[innerWidth,innerHeight]};
  })()`);
  const stats=values=>{const sorted=[...values].sort((a,b)=>a-b);return {median:(sorted[4]+sorted[5])/2,worst:sorted.at(-1)};};
  try{
    for(const kind of actions){
      const rows=[];
      for(let i=0;i<12;i++){
        const row=await trial(kind);
        if(i>=2)rows.push(row);
      }
      for(const row of rows){
        assert.equal(row.before.frame,start.frame,'world frame moved during controlled performance run');
        assert.equal(row.after.frame,start.frame);
        assert.deepEqual(row.viewport,start.viewport);
        if(kind==='unchanged')assert.equal(row.counts.visual,0,JSON.stringify(row.attributeKinds));
        if(kind==='single')assert.notEqual(row.before.primary,row.after.primary,'single color change did not reach root');
        if(kind==='switchToLegacy')assert.equal(row.after.pipeline,'Legacy');
        else {assert.equal(row.after.pipeline,'Next');assert.ok(row.after.planCount>0,'Next did not commit plans');}
      }
      report.actions[kind]={rows,commitMs:stats(rows.map(r=>r.commitMs)),frameMs:stats(rows.map(r=>r.frameMs)),
        counts:Object.fromEntries(Object.keys(rows[0].counts).map(k=>[k,stats(rows.map(r=>r.counts[k]))]))};
      console.log('Next performance',kind,report.actions[kind].commitMs,report.actions[kind].counts);
    }
    // Alternate between real sibling buttons. Include the browser dispatch and
    // layout in elapsed time, but keep it separate from synchronous commit times.
    const targets=await evaluate(`['#theme-palette-btn','#runtime-editor-launch','[data-service="settings"]','#world-editor-launch']
      .map(s=>document.querySelector(s)).filter(el=>el&&el.checkVisibility()&&el.getBoundingClientRect().width>0)
      .map(el=>{const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})`);
    assert.ok(targets.length>=2,'two visible toolbar controls required');
    const hover=[],concurrent=[];
    for(let i=0;i<24&&hover.length<10;i++){
      const point=targets[i%2];
      await evaluate(`(()=>{
        const p=__perfTheme,c=__ui;
        p.before={...c.themeSession.work};p.records=[];
        p.observer=new MutationObserver(rows=>p.records.push(...rows));
        p.observer.observe(c.root,{subtree:true,childList:true,attributes:true});
        p.start=performance.now();
      })()`);
      await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
      const row=await evaluate(`(async()=>{
        const p=__perfTheme,c=__ui;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        p.observer.disconnect();
        const el=document.elementFromPoint(${point.x},${point.y}).closest('[data-theme-host-id]');
        const work={...c.themeSession.work};
        for(const k in work)work[k]-=p.before[k];
        return {elapsed:performance.now()-p.start,work,state:el?.dataset.nextSurfaceState,
          attributes:p.records.filter(r=>r.type==='attributes').length,
          structural:p.records.filter(r=>r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(
            n=>n instanceof Element&&!n.matches('[data-next-decoration]'))).map(r=>r.target.id||r.target.className||r.target.tagName),
          nodes:p.records.filter(r=>r.type==='childList').length,
          total:c.themeSession.receipt(document.documentElement).planCount};
      })()`);
      if(i>=2)(row.structural.length?concurrent:hover).push(row);
    }
    report.actions.hover={rows:hover,concurrent,elapsed:stats(hover.map(r=>r.elapsed))};
    assert.equal(hover.length,10,'need ten isolated hover samples');
    for(const row of hover){
      assert.equal(row.state,'hover',JSON.stringify(row));
      assert.ok(row.work.scheduled===1&&row.work.full===0&&row.work.visited<row.total&&row.work.committed>0,JSON.stringify(row));
    }
    report.passed=true;
    return report;
  }catch(error){
    report.passed=false;report.error=String(error);
    throw error;
  }finally{
    await evaluate(`(async()=>{
      const c=globalThis.__ui,p=globalThis.__perfTheme;
      if(!c.nextTheme)c.requestThemePipeline(true);
      c.requestThemeRecipe(undefined);
      if(p.wasRunning)c.commands.start();
      delete globalThis.__perfTheme;
    })()`);
    await writeFile(output,JSON.stringify(report,null,2));
  }
}
