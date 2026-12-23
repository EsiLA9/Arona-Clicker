/** Theme VII structural-scale/role-change gate.
 * Actual mounted UIController and its writer, controlled disposable markup,
 * same inputs and 2 warmups + 10 complete rows per scale. No timing threshold
 * invented before measuring. The independent --theme-controls gate exercises
 * shared-ten and thousand independent color values through the real writer.
 */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

async function installScale(){
  const {renderUIHost}=await import('/src/ui/presentation/presentation-service.ts');
  const {createThemedUIContext}=await import('/src/ui/controller/controller-theme.ts');
  const {nextThemeSheetMetrics}=await import('/src/ui/presentation/next-theme-sheet.ts');
  const c=__ui,s=c.themeSession; c.commands.stop();
  const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const difference=(a,b)=>Object.fromEntries(Object.keys(b??{}).map(k=>[k,typeof b[k]==='number'?b[k]-(a?.[k]??0):b[k]]));
  const snapshot=()=>({work:{...s.work},cache:{...s.cache?.counts},surface:{...s.cache?.surfaces?.counts},
    inkCounter:s.cache?.surfaces?.counts?.ink===undefined?null:{surface:s.cache.surfaces.counts.ink,content:s.cache.counts.contentInk??null},subscriptions:s.bindings&&[...s.bindings.values()].some(b=>'stateDriven' in b)?[...s.bindings.values()].filter(b=>b.stateDriven===true).length:null,resources:nextThemeSheetMetrics(document),frame:c.game.state.totalFrames,
    viewport:[innerWidth,innerHeight],registered:s.bindings?.size??null,hoverQueue:s.hover?.size??null,
    rules:document.querySelectorAll('[data-next-rule]').length,decorations:document.querySelectorAll('[data-next-decoration]').length});
  const mountMarkup=wrappers=>{
    const ctx=createThemedUIContext(c);const host=document.createElement('aside');host.id='vii-scale-fixture';
    host.style.cssText='position:fixed;width:500px;height:260px;overflow:auto;left:4px;bottom:0;z-index:9999;background:transparent';
    let markup='';
    for(let i=0;i<100;i++){
      let item=renderUIHost(ctx,{hostId:'rightPanel.spot',surface:'panel',className:'vii-scale-panel',attributes:{'data-next-instance':'vii-scale-surface:'+i,'data-ui-host-fallback':'rightPanel'},
        content:'<span data-next-ink="body">x</span>'+(i===0?'<input value="unchanged" aria-label="role change audit">':'')});
      for(let j=0;j<wrappers/100;j++)item=renderUIHost(ctx,{hostId:'shell',surface:'none',className:'vii-scale-structure',
        attributes:{'data-next-instance':'vii-scale-shell:'+i+':'+j},content:item});
      markup+=item;
    }
    host.innerHTML=markup;c.root.append(host);
    return host;
  };
  const remove=()=>document.querySelector('#vii-scale-fixture')?.remove();
  const count=(host,cls)=>{
    const es=[...host.querySelectorAll(cls)],rows=es.map(e=>({el:e,receipt:s.receipt(e)}));
    return {total:es.length,relationships:rows.filter(r=>r.receipt?.control).length,
      plans:rows.filter(r=>r.receipt?.plan).length,paintPlans:rows.filter(({receipt})=>receipt?.plan&&
        (Object.keys(receipt.plan.styles??{}).some(k=>/^(background|border|box-shadow|position|isolation|opacity)/.test(k))||(receipt.plan.children?.length??0)>0)).length,
      decoration:es.reduce((n,e)=>n+e.querySelectorAll(':scope > [data-next-decoration]').length,0),
      ruleMarkers:es.filter(e=>e.hasAttribute('data-next-rule')).length,
      native:rows.filter(r=>r.receipt?.stateDriver==='native-css').length,
      dynamic:rows.filter(r=>r.receipt?.stateDriver==='theme').length,
      noOutput:rows.filter(r=>r.receipt?.hasOutput===false).length,
      inkAnchors:es.reduce((n,e)=>n+e.querySelectorAll(':scope > [data-next-plate],:scope > .presentation-host-content > [data-next-plate]').length,0)};
  };
  const watch=()=>{
    const changes=[],mo=new MutationObserver(r=>changes.push(...r));mo.observe(document.documentElement,{attributes:true,subtree:true,childList:true});
    return ()=>{changes.push(...mo.takeRecords());mo.disconnect();
      const other=changes.filter(r=>r.target===c.root&&r.attributeName?.startsWith('data-ui-refresh-behavior')).length;
      return {other,total:changes.length,styles:changes.filter(r=>r.attributeName==='style').length,visual:changes.filter(r=>r.type==='childList'||r.attributeName?.startsWith('data-next-')).length};};
  };
  globalThis.viiScale={
    async trial(wrappers){
      if(c.nextTheme)c.requestThemePipeline(false);
      remove();const host=mountMarkup(wrappers);await settle();
      const before=snapshot(),stop=watch(),begin=performance.now();
      c.requestThemePipeline(true);
      const layoutStart=performance.now();document.body.getBoundingClientRect();
      const layoutMs=performance.now()-layoutStart,commitMs=performance.now()-begin;
      await settle();const twoFramesMs=performance.now()-begin,after=snapshot(),mutations=stop();
      const panels=count(host,'.vii-scale-panel'),structure=count(host,'.vii-scale-structure');
      // capture independently before cleanup; no style inspection participates in solving
      c.requestThemePipeline(false);remove();await settle();const clean=snapshot();
      return {wrappers,commitMs,layoutMs,twoFramesMs,before,after,clean,panels,structure,mutations,
        delta:{work:difference(before.work,after.work),cache:difference(before.cache,after.cache),surface:difference(before.surface,after.surface)}};
    },
    async roleLoops(baseline){
      if(c.nextTheme)c.requestThemePipeline(false);remove();
      const host=mountMarkup(0);await settle();c.requestThemePipeline(true);await settle();
      const panel=host.querySelector('.vii-scale-panel');const input=panel.querySelector('input');input.focus({preventScroll:true});
      const state=()=>{
        const receipt=s.receipt(panel),p=receipt?.plan;
        return {active:receipt?.hasOutput??!!p,hasPlan:!!p,styles:Object.keys(p?.styles??{}),childIds:p?.children?.map(x=>x.layerId)??[],
          realDecoration:panel.querySelectorAll(':scope > [data-next-decoration]').length,rule:panel.getAttribute('data-next-rule'),
          focus:document.activeElement===input,value:input.value,same:host.querySelector('.vii-scale-panel')===panel,whole:snapshot()};
      };
      const first=state(),rounds=[];
      for(let i=0;i<12;i++){
        const row={iteration:i,warmup:i<2};
        const t0=performance.now();panel.setAttribute('data-ui-host-intent','structure');
        // Actual mutation observation, not a manual refresh bypass.
        await settle();if(!baseline)for(let j=0;s.receipt(panel)?.plan&&j<8;j++)await settle();
        row.structure={...state(),ms:performance.now()-t0};
        const t1=performance.now();panel.setAttribute('data-ui-host-intent','panel');
        await settle();if(!baseline)for(let j=0;!s.receipt(panel)?.plan&&j<8;j++)await settle();
        row.surface={...state(),ms:performance.now()-t1};rounds.push(row);
      }
      c.requestThemePipeline(false);await settle();const legacy=state();
      c.requestThemePipeline(true);await settle();const reentry=state();
      c.requestThemePipeline(false);remove();await settle();const clean=snapshot();
      return {first,rounds,legacy,reentry,clean};
    },
    finish(){if(c.nextTheme)c.requestThemePipeline(false);remove();delete globalThis.viiScale;}
  };
}
export async function runThemeOwnershipScale(api){
  const {evaluate}=api,baseline=process.env.ARONA_THEME_OWNERSHIP_BASELINE==='1';
  const stat=rows=>{const sorted=[...rows].sort((a,b)=>a-b);return {median:(sorted[4]+sorted[5])/2,max:sorted.at(-1)};};
  const report={baseline,head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),productionBaseline:baseline?'ff46c81a':null,
    browser:await evaluate('({agent:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio})'),
    warmup:2,formal:10,groups:{},roleLoops:null,passed:false,
    sharedDistinct:'Separate --theme-controls gate: 1000 ten-themes and 1000 single-values actual CSSOM scale. Not repeated in this collector scenario.'};
  const artifact='.test-artifacts/theme-ownership-scale'+(baseline?'-baseline':'')+'.json',write=()=>writeFile(artifact,JSON.stringify(report,null,2));
  try{
    await enterOffice(api);await evaluate('('+installScale.toString()+')()');
    for(const wrappers of [0,100,1000]){
      const warmups=[],rows=[],concurrent=[];
      for(let i=0;i<24&&rows.length<10;i++){
        const r=await evaluate('viiScale.trial('+wrappers+')');
        if(i<2)warmups.push(r);
        else if(r.mutations.other)concurrent.push(r);else rows.push(r);
      }
      assert.equal(rows.length,10,'ten isolated rows required');
      report.groups[wrappers]={rows,warmups,concurrent,commit:stat(rows.map(r=>r.commitMs)),layout:stat(rows.map(r=>r.layoutMs)),twoFrames:stat(rows.map(r=>r.twoFramesMs))};
      for(const r of rows){
        assert.equal(r.before.frame,r.after.frame,'unexpected world progression');
        assert.deepEqual(r.before.viewport,r.after.viewport);
        assert.equal(r.panels.total,100);assert.equal(r.panels.plans,100,'fixed real surface count changed');
        assert.equal(r.panels.decoration,100,'all real panels must retain their explicit workspace decoration in both revisions');
        assert.equal(r.structure.total,wrappers);
        assert.equal(r.clean.resources.refs,0,'full exit did not return resources');
        if(!baseline){
          assert.equal(r.structure.relationships,wrappers,'marked structure missing from relation diagnostics');
          for(const field of ['plans','paintPlans','decoration','ruleMarkers','native','dynamic','inkAnchors'])
            assert.equal(r.structure[field],0,'pure wrapper gained '+field);
        }
      }
      await write();console.log('Theme VII structure scale',wrappers,report.groups[wrappers].commit,rows[0].delta,rows[0].structure);
    }
    if(!baseline){
      const zero=report.groups[0].rows[0];
      for(const wrappers of [100,1000])for(const row of report.groups[wrappers].rows){
        assert.equal(row.delta.surface.solves,zero.delta.surface.solves,'wrappers caused additional surface solves');
        assert.equal(row.delta.surface.ink,zero.delta.surface.ink,'wrappers added surface ink work');
        assert.equal(row.delta.cache.plans,zero.delta.cache.plans,'wrappers caused additional compiled plans');
        for(const field of ['contentInk','contentPlans','scopePlans','specializedPlans'])assert.equal(row.delta.cache[field],zero.delta.cache[field],'wrappers added '+field);
        assert.equal(row.after.subscriptions,zero.after.subscriptions,'wrappers added state-driven bindings');
        for(const field of ['rules','refs','declarations'])assert.equal(row.after.resources[field],zero.after.resources[field],'wrappers added CSSOM '+field);
      }
    }else{
      assert.ok(report.groups[100].rows[0].structure.plans>0&&report.groups[1000].rows[0].structure.plans>0,'baseline should expose meaningless structural plans');
    }
    report.roleLoops=await evaluate('viiScale.roleLoops('+baseline+')');await write();
    const {first,rounds,legacy,reentry,clean}=report.roleLoops;assert.equal(rounds.length,12);
    if(!baseline){
      const sameMetrics=(a,b)=>assert.deepEqual(a.whole.resources,b.whole.resources,'role cycling changed owned stylesheet resources');
      for(const row of rounds){
        assert.equal(row.structure.hasPlan,false,'same node role not downgraded by marker observation');
        assert.equal(row.structure.realDecoration,0,'old decoration survived downgrade');
        assert.equal(row.structure.rule,null,'old rule marker survived downgrade');
        assert.ok(row.surface.hasPlan,'surface not restored');
        assert.ok(row.structure.same&&row.surface.same&&row.structure.focus&&row.surface.focus,'role change replaced focused business element');
        assert.equal(row.structure.value,'unchanged');assert.equal(row.surface.value,'unchanged');
        sameMetrics(row.surface,first);sameMetrics(row.structure,rounds[0].structure);
        assert.equal(row.surface.whole.subscriptions,first.whole.subscriptions,'state-driven subscription count grew after upgrade');
        assert.equal(row.structure.whole.subscriptions,rounds[0].structure.whole.subscriptions,'state-driven subscription count grew after downgrade');
        assert.equal(row.surface.whole.registered,first.whole.registered,'registered instance references grew');
        assert.equal(row.structure.whole.registered,first.whole.registered,'role change destroyed or duplicated relationship identity');
        assert.equal(row.surface.whole.decorations,first.whole.decorations,'decoration count grew across role switches');
        assert.equal(row.structure.whole.decorations,rounds[0].structure.whole.decorations,'downgraded decoration count grew');
      }
      assert.ok(reentry.hasPlan&&reentry.same,'Next reentry failed after repeated role switches');
      sameMetrics(reentry,first);
    }
    assert.equal(legacy.whole.resources.refs,0);assert.equal(clean.resources.refs,0);
    report.passed=true;
  }catch(e){report.error=String(e?.stack??e);throw e;}
  finally{await write();await evaluate('globalThis.viiScale?.finish()').catch(()=>{});}
}
