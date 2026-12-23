/** Theme VII: independent browser audit, no production registration table.
 * Default checks intended correct behavior; explicit historical mode reproduces
 * the four known faults. Fresh disposable profile created by browser harness.
 */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';
import {expectations,mountColumns,removeColumns,mountOwnModalCase} from './theme-ownership-fixtures.mjs';

const file='.test-artifacts/theme-ownership-audit';
const semantics=['background-color','background-image','border-top-width','border-top-color','border-right-width','border-right-color',
  'border-bottom-width','border-bottom-color','border-left-width','border-left-color','border-top-left-radius','border-top-right-radius',
  'border-bottom-left-radius','border-bottom-right-radius','box-shadow','opacity','mix-blend-mode','filter','backdrop-filter',
  'clip','clip-path','position','transform','isolation','z-index','padding-top','padding-right','padding-bottom','padding-left',
  'color','fill','display','visibility','overflow-x','overflow-y','pointer-events'];
const markers=['data-next-host-id','data-theme-host-id','data-column-instance','data-next-instance','data-flow-entry-key','data-next-ink',
  'data-next-decoration','data-next-rule','data-next-surface','data-workspace-surface'];
function startWatch(){
  const mutations=[],cssom={insertRule:0,deleteRule:0,replace:0,replaceSync:0,setProperty:0,removeProperty:0},undos=[];
  const mo=new MutationObserver(rows=>mutations.push(...rows));
  mo.observe(document.documentElement,{subtree:true,attributes:true,attributeOldValue:true,childList:true});
  for(const [proto,names] of [[CSSStyleSheet.prototype,['insertRule','deleteRule','replace','replaceSync']],[CSSStyleDeclaration.prototype,['setProperty','removeProperty']]]){
    for(const name of names){const old=proto[name];if(typeof old!=='function')continue;
      proto[name]=function(...args){if(proto===CSSStyleSheet.prototype||this.parentRule)cssom[name]++;return old.apply(this,args);};undos.push(()=>{proto[name]=old;});
    }
  }
  globalThis.viiObserve=()=>{mutations.push(...mo.takeRecords());mo.disconnect();undos.reverse().forEach(fn=>fn());
    const dom={};for(const row of mutations){const k=row.type==='attributes'?row.attributeName:row.type;dom[k]=(dom[k]??0)+1;}
    return {dom,cssom};};
}
async function snapshot(selectors,properties,markers,controller){
  const c=controller==='modal'?viiOwn.ctrl:__ui,session=c.themeSession;
  const {UI_HOST_REGISTRY}=await import('/src/ui/runtime/ui-host-registry.ts');
  const {nextThemeSheetMetrics}=await import('/src/ui/presentation/next-theme-sheet.ts');
  const safe=value=>JSON.parse(JSON.stringify(value??null,(_k,v)=>v instanceof Element?{tag:v.tagName,id:v.id,host:v.dataset?.nextHostId??v.dataset?.themeHostId}:v instanceof Map?[...v]:v instanceof Set?[...v]:v));
  const doc=document,controlRows=[],seen=new Set();
  const rules=[],unreadable=[];
  for(const sheet of [...doc.styleSheets,...doc.adoptedStyleSheets]){
    const origin=sheet.href??sheet.ownerNode?.getAttribute('data-vite-dev-id')??(sheet.ownerNode?.hasAttribute('data-next-theme-sheet')?'owned fallback':sheet.ownerNode?.tagName??'adopted');
    function walk(list){
      for(const r of list){
        if(r instanceof CSSMediaRule&&!matchMedia(r.conditionText).matches)continue;
        if(typeof CSSSupportsRule!=='undefined'&&r instanceof CSSSupportsRule&&!CSS.supports(r.conditionText))continue;
        if(r.selectorText){
          const props=Array.from(r.style??[]),relevant=props.filter(p=>properties.includes(p)||p.startsWith('--')||p==='background'||p==='border'||p==='padding'||p==='border-radius'||p==='transition');
          if(relevant.length)rules.push({selector:r.selectorText,origin,props:relevant,css:r.style.cssText});
        }else if(r.cssRules)walk(r.cssRules);
      }
    }
    try{walk(sheet.cssRules);}catch(error){unreadable.push({origin,error:String(error)});}
  }
  const varRules=rules.filter(r=>r.props.some(p=>p.startsWith('--')));
  const readStyle=s=>Object.fromEntries(properties.map(p=>[p,s.getPropertyValue(p)]));
  const id=e=>({tag:e.localName,id:e.id??'',class:typeof e.className==='string'?e.className:e.getAttribute('class'),host:e.dataset?.nextHostId??e.dataset?.themeHostId??null,
    instance:e.dataset?.nextInstance??e.dataset?.columnInstance??null});
  const matches=(element,rule)=>{try{return element.matches(rule.selector.replace(/::(?:before|after)\b/g,''));}catch{return false;}};
  const key=e=>{const r=session.receipt(e);return r?.control?.key??r?.plan?.key??null;};
  for(const e of doc.querySelectorAll(['html','#ui-background-layer',...markers.map(a=>'['+a+']'),...Object.keys(selectors),'.workspace-column__slot','.workspace-column__viewport','.workspace-column__body','.presentation-host-background','.presentation-host-content'].join(','))){
    if(!(e instanceof Element)||seen.has(e))continue;
    seen.add(e);
    const receipt=e instanceof HTMLElement?session.receipt(e):null,p=receipt?.plan;
    const matrix=e.getBoundingClientRect(),cs=getComputedStyle(e);
    let ancestor=e;const chain=[],providers={};
    const vars=new Set([...Object.keys(p?.vars??{}),'--ac-primary','--ac-bg','--next-surface-body-ink','--next-surface-body-plate']);
    const matched=rules.filter(rule=>matches(e,rule));
    for(const rule of matched)for(const prop of rule.props)if(prop.startsWith('--'))vars.add(prop);
    while(ancestor){
      const a=getComputedStyle(ancestor),own=Array.from(ancestor.style??[]).filter(v=>vars.has(v));
      for(const v of own)if(!providers[v])providers[v]={target:id(ancestor),value:ancestor.style.getPropertyValue(v),kind:'inline'};
      for(const rule of varRules.filter(r=>matches(ancestor,r))){
        for(const v of rule.props.filter(p=>vars.has(p)))if(!providers[v])providers[v]={target:id(ancestor),origin:rule.origin,selector:rule.selector,kind:'matching rule (candidate)'};
      }
      chain.push({element:id(ancestor),opacity:a.opacity,filter:a.filter,blend:a.mixBlendMode,clip:a.clipPath});ancestor=ancestor.parentElement;
    }
    const layers=[...e.querySelectorAll(':scope > [data-next-decoration],:scope > [data-next-decoration] > *,:scope > .presentation-host-background,:scope > .presentation-host-background > *')].map(n=>{
      return {id:n.getAttribute('data-next-decoration'),node:id(n),appearance:readStyle(getComputedStyle(n)),hidden:!n.getClientRects().length};
    });
    const matchedCoverage=Object.keys(selectors).filter(selector=>e.matches(selector));
    const hit=(matrix.width>0&&matrix.height>0)?doc.elementFromPoint(matrix.left+matrix.width/2,matrix.top+matrix.height/2):null;
    controlRows.push({...id(e),key:key(e),expectations:matchedCoverage,viewId:session.viewId,
      business:e.getAttribute('data-column-key')??e.getAttribute('data-ui-spot-card')??e.getAttribute('data-open-spot-gacha')??null,
      intent:receipt?.intent??receipt?.control?.intent??null,parts:safe(receipt?.parts??receipt?.ownership),sourceChains:safe(receipt?.sourceChains),
      relation:safe(receipt?.control),contentInk:safe(receipt?.contentInk??p?.contentInk),samples:safe(receipt?.currentSamples??receipt?.samples),stateDriver:receipt?.stateDriver??null,
      plan:p?{key:p.key,vars:Object.keys(p.vars??{}),styles:p.styles,attrs:p.attrs,childIds:p.children?.map(row=>row.layerId)}:null,
      noPlan:!p?(c.nextTheme?(receipt?'relation-only/support': 'no production receipt'):'Legacy (no analogous writer plan)'):null,
      inline:Object.fromEntries(Array.from(e.style??[]).map(k=>[k,{value:e.style.getPropertyValue(k),priority:e.style.getPropertyPriority(k)}])),
      style:readStyle(cs),ancestor:chain,layers,before:{content:getComputedStyle(e,'::before').content,style:readStyle(getComputedStyle(e,'::before'))},
      after:{content:getComputedStyle(e,'::after').content,style:readStyle(getComputedStyle(e,'::after'))},box:[matrix.x,matrix.y,matrix.width,matrix.height],
      scroll:[e.scrollTop,e.scrollLeft,e.scrollHeight,e.scrollWidth],hit:hit?id(hit):null,hitWithin:!!hit&&(hit===e||e.contains(hit)),
      computedVariables:Object.fromEntries([...vars].map(v=>[v,cs.getPropertyValue(v)])),providerCandidates:providers,
      rules:matched.map(r=>({selector:r.selector,origin:r.origin,css:r.css}))});
  }
  const registry=UI_HOST_REGISTRY.all().map(d=>({...d,seen:controlRows.some(r=>r.host===d.id||r.key?.hostId===d.id)}));
  return {pipeline:c.nextTheme?'Next':'Legacy',rows:controlRows,registry,extraHosts:[...new Set(controlRows.map(r=>r.host??r.key?.hostId).filter(x=>x&&!registry.some(d=>d.id===x)))],
    service:nextThemeSheetMetrics(doc),rules:doc.querySelectorAll('[data-next-rule]').length,decorations:doc.querySelectorAll('[data-next-decoration]').length,
    counts:{work:{...session.work},theme:{...session.cache?.counts},surface:{...session.cache?.surfaces?.counts},
      // Ink and subscription counters did not exist on the 0747 baseline: retain unknown rather than impute zero.
      ink:session.cache?.surfaces?.counts?.ink===undefined?null:{surface:session.cache.surfaces.counts.ink,content:session.cache.counts.contentInk??null},subscriptions:session.bindings&&[...session.bindings.values()].some(b=>'stateDriven' in b)?[...session.bindings.values()].filter(b=>b.stateDriven===true).length:null},unreadableStyles:unreadable,
    sheets:[...doc.adoptedStyleSheets].map(s=>Array.from(s.cssRules,r=>r.cssText))};
}
/** All three controls visibly or structurally fail: no dependence on a plan. */
function installNegativeControls(){
  const {body,head}=document;
  const root=document.createElement('section');root.id='vii-neg';root.style.cssText='position:fixed;left:25px;top:400px;width:220px;height:120px;z-index:99999;background:rgb(0,0,0)';
  const pseudo=document.createElement('div');pseudo.id='vii-neg-pseudo';pseudo.style.cssText='position:absolute;left:0;top:0;width:80px;height:80px';
  const parent=document.createElement('div');parent.id='vii-neg-parent';parent.style.cssText='position:absolute;left:90px;top:0;width:80px;height:80px;opacity:.5;background:rgb(0,0,0)';
  const mark=document.createElement('div');mark.id='vii-neg-marker';mark.style.cssText='width:80px;height:80px;background:rgb(0,255,0)';parent.append(mark);
  root.append(pseudo,parent);body.append(root);
  const style=document.createElement('style');style.id='vii-delayed-css';
  // Insert after render, not part of the initial compiled style list.
  style.textContent='#vii-neg-pseudo::before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgb(255,0,0),rgb(255,0,0))}';head.append(style);
  return {points:{pseudo:[50,425],opacity:[140,425]}};
}
async function measureNegativeLease(){
  const {bindThemeRules,nextThemeSheetMetrics}=await import('/src/ui/presentation/next-theme-sheet.ts');
  const before=nextThemeSheetMetrics(document),lease=bindThemeRules(document,'vii-negative',[{'--ac-bg':'rgb(21,22,23)'}]);
  if(!lease)throw Error('Negative lease setup failed');
  const leak=nextThemeSheetMetrics(document);lease.release();return {before,leak,after:nextThemeSheetMetrics(document)};
}
export async function runThemeOwnershipAudit(api) {
  const {evaluate,send,clickVisible,wait}=api;
  const baseline=process.env.ARONA_THEME_OWNERSHIP_BASELINE==='1';
  const report={baseline,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),browser:await evaluate('({agent:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio})'),
    expectations,stages:{},issues:[],passed:false};
  const write=()=>writeFile(file+(baseline?'-baseline':'')+'.json',JSON.stringify(report,null,2));
  const run=(fn,...args)=>evaluate('('+fn.toString()+')('+args.map(x=>JSON.stringify(x)).join(',')+')');
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))).then(()=>Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming().endTime!==Infinity).map(a=>Promise.race([a.finished.catch(()=>{}),new Promise(r=>setTimeout(r,750))]))))');
  const stage=async(name,controller='office',points={})=>{
    await settle();
    const s=await run(snapshot,expectations,semantics,markers,controller);
    s.effects=await evaluate('globalThis.viiObserve?.()');// Preserve actual warnings.
    const path=file+(baseline?'-baseline':'')+'-'+name+'.png',png=(await send('Page.captureScreenshot',{format:'png'})).data;
    await writeFile(path,Buffer.from(png,'base64'));s.screenshot=path;
    if(Object.keys(points).length)s.pixels=await evaluate('(async()=>{const i=new Image();i.src="data:image/png;base64,"+'+JSON.stringify(png)+';await i.decode();const v=document.createElement("canvas");v.width=i.width;v.height=i.height;const c=v.getContext("2d");c.drawImage(i,0,0);return Object.fromEntries(Object.entries('+JSON.stringify(points)+').map(([k,[x,y]])=>[k,[...c.getImageData(Math.round(x*i.width/innerWidth),Math.round(y*i.height/innerHeight),1,1).data].slice(0,3)]))})()');
    report.stages[name]=s;await write();console.log('Theme VII audit',name,s.rows.length,s.service,s.counts);
    return s;
  };
  const switchStage=async(name,next,controller='office',points={})=>{
    await run(startWatch);
    const c=controller==='modal'?'viiOwn.ctrl':'__ui';
    await evaluate('('+c+'.requestThemePipeline('+next+'),true)');
    await wait(()=>evaluate(c+'.nextTheme==='+next+' && document.documentElement.hasAttribute("data-theme-next")==='+next),'pipeline did not switch: '+name);
    return stage(name,controller,points);
  };
  const find=(s,selector)=>s.rows.find(r=>r.expectations.includes(selector));
  const actual=(s,selector)=>{const x=find(s,selector);assert.ok(x,selector+' absent from actual '+s.pipeline);return x;};
  const equalRgb=(value,expected)=>value?.length===3&&value.every((n,i)=>Math.abs(n-expected[i])<=2);
  try{
    await switchStage('selector-legacy',false);await switchStage('selector-next',true);await switchStage('selector-return',false);
    await enterOffice(api);await evaluate('void __ui.commands.stop()');
    const office=await switchStage('office-legacy',false),next=await switchStage('office-next',true),restored=await switchStage('office-return',false);
    const narration=actual(office,'.chat-narration-text'),ink=actual(next,'.chat-narration-text'),again=actual(restored,'.chat-narration-text');
    assert.equal(again.style['background-color'],narration.style['background-color'],'legacy narration not restored');
    const narrationFault=ink.style['background-color']!=='rgba(0, 0, 0, 0)'&&ink.style['border-top-left-radius']==='6px'&&ink.style['padding-top']==='3px';
    await run(mountColumns);
    const points={none:[155,280],panel:[455,280]};
    const old=await switchStage('probe-legacy',false,'office',points),probe=await switchStage('probe-next',true,'office',points),returns=await switchStage('probe-return',false,'office',points);
    const unpainted=actual(probe,'#vii-none'),panel=actual(probe,'#vii-panel'),shell=actual(probe,'#vii-shell'),button=actual(probe,'#theme-palette-btn');
    const checks={noneStack:unpainted.plan?.childIds?.includes('@stack')===true||unpainted.layers.some(l=>l.id==='@stack'),
      shellCleared:shell.style['background-color']!=='rgb(30, 40, 50)',stickyRewritten:button.style.position!=='sticky',narrationFault};
    report.detected=checks;
    if(baseline){for(const [key,bad] of Object.entries(checks))assert.equal(bad,true,'baseline did not reproduce '+key);}
    else{
      for(const [key,bad] of Object.entries(checks))assert.equal(bad,false,'regression '+key);
      assert.equal(unpainted.plan,null,'structural none must not have a placeholder plan');
      assert.equal(shell.plan,null,'structural fixed backing must not receive a drawing plan');
      assert.equal(shell.samples?.confidence,'unknown','unknown fixed business backing not reported');
      assert.deepEqual(button.relation?.backingParent,shell.key,'fixed business backing was skipped as if transparent');
      assert.notDeepEqual(button.relation?.styleParent,shell.key,'non-provider wrapper was mistaken for CSS source');
      assert.ok(equalRgb(probe.pixels.none,[50,20,30]),'none covered its fixture backing');
      assert.equal(ink.style['padding-top'],narration.style['padding-top'],'ordinary narration padding changed');
      assert.ok(!ink.plan?.attrs?.['data-next-surface'] && !ink.plan?.childIds?.length,'narration obtained a generic surface');
      if(ink.contentInk?.plate){
        assert.match(ink.contentInk.reason,/^(unknown-background-protected|conflicting-background-protected)$/,'ordinary narration used unverified plate');
        assert.equal(ink.style['border-top-left-radius'],'4px','only existing local protection geometry allowed');
      }else{
        assert.equal(ink.style['background-color'],'rgba(0, 0, 0, 0)','readable narration gained a background');
        assert.equal(ink.style['border-top-left-radius'],narration.style['border-top-left-radius'],'readable narration radius changed');
      }
      const readable=actual(probe,'#vii-readable-text');
      assert.notEqual(readable.samples?.confidence,'unknown','known opaque fixture backing was not resolved');
      assert.equal(readable.contentInk?.plate,undefined,'known readable fixture obtained a protection plate');
      assert.equal(readable.style['background-color'],'rgba(0, 0, 0, 0)','known readable fixture painted a permanent background');
      assert.equal(readable.style['border-top-left-radius'],'0px');
    }
    assert.ok(panel.box[2]>0&&panel.box[3]>0,'panel comparison missing');
    assert.ok(equalRgb(returns.pixels.none,[50,20,30]),'legacy backing restoration invalid');
    report.legacyFirstMountFault=!equalRgb(old.pixels.none,[50,20,30]);
    if(!baseline)assert.equal(report.legacyFirstMountFault,false,'Legacy first mount concealed backing');
    if(baseline)assert.ok(!equalRgb(probe.pixels.none,old.pixels.none),'none drawing did not change screenshot');
    assert.equal(actual(returns,'#vii-shell').style['background-color'],'rgb(30, 40, 50)');
    assert.equal(actual(returns,'#theme-palette-btn').style.position,'sticky');
    assert.ok(await evaluate('document.querySelector("#vii-none")===viiNone && document.querySelector("#theme-palette-btn")===viiButton'),'same host replaced during switch');
    await run(removeColumns);
    // Independent delayed CSS and ancestor-paint negatives. Detection must work without a theme plan.
    const n=await run(installNegativeControls);
    const nExpect={...expectations,'#vii-neg-pseudo':{},'#vii-neg-marker':{},'#vii-neg-parent':{}};
    await settle();
    const negative=await run(snapshot,nExpect,semantics,markers,'office');
    const negShot=(await send('Page.captureScreenshot',{format:'png'})).data;
    const negColors=await evaluate('(async()=>{const i=new Image();i.src="data:image/png;base64,"+'+JSON.stringify(negShot)+';await i.decode();const cv=document.createElement("canvas");cv.width=i.width;cv.height=i.height;const c=cv.getContext("2d");c.drawImage(i,0,0);return Object.fromEntries(Object.entries('+JSON.stringify(n.points)+').map(([k,[x,y]])=>[k,[...c.getImageData(Math.round(x*i.width/innerWidth),Math.round(y*i.height/innerHeight),1,1).data].slice(0,3)]))})()');
    const lease=await run(measureNegativeLease);
    report.negatives={pseudo:actual(negative,'#vii-neg-pseudo'),opacity:actual(negative,'#vii-neg-marker'),pixels:negColors,lease};
    assert.notEqual(report.negatives.pseudo.before.style['background-image'],'none');
    assert.ok(equalRgb(negColors.pseudo,[255,0,0]));
    assert.ok(report.negatives.opacity.ancestor.some(r=>r.opacity==='0.5'));
    assert.ok(!equalRgb(negColors.opacity,[0,255,0])&&negColors.opacity[1]>100,'ancestor opacity invisible to detector');
    assert.ok(lease.leak.refs>lease.before.refs,'negative lease did not create observable extra reference');
    assert.deepEqual(lease.after,lease.before,'negative lease not cleaned');
    await writeFile(file+'-negatives.png',Buffer.from(negShot,'base64'));
    await evaluate('document.querySelector("#vii-neg").remove();document.querySelector("#vii-delayed-css").remove();true');
    report.modalFixture=await run(mountOwnModalCase);
    if(!await evaluate('!!document.querySelector("[data-open-spot-gacha]")'))await clickVisible('[data-column-action="tools:spot"]');
    await clickVisible('[data-open-spot-gacha]');await wait(()=>evaluate('!!document.querySelector(".app-modal .modal-panel")'),'real modal missing');
    await switchStage('modal-legacy',false,'modal');await switchStage('modal-next',true,'modal');await switchStage('modal-return',false,'modal');
    await clickVisible('.app-modal .modal-close');await stage('modal-closed','modal');
    await evaluate('viiOwn.ctrl.destroy();viiOwn.game.dispose();true');
    const destroyed=await stage('destroyed','modal');assert.equal(destroyed.service.refs,0,'view owned references remain after destruction');
    report.coverage=Object.fromEntries([...new Set(Object.values(report.stages).flatMap(s=>s.registry.map(r=>r.id)))].map(id=>[id,Object.entries(report.stages).filter(([,s])=>s.registry.some(r=>r.id===id&&r.seen)).map(([name])=>name)]));
    report.limitations=['CSSOM matching rules and variable providers are candidates, not a complete cascade trace (pseudo/group selectors may include alternatives).',
      'Independent editor preview and other runtime content variants are covered by the existing --theme-consumers/--theme-author/--theme-locations gates; no claim that this office+selector+gacha route covers every registered target.',
      'On baseline, no separate Ink/subscription count exists; missing metric is recorded as unknown.'];
    report.passed=true;
  }catch(error){report.error=String(error?.stack??error);throw error;}
  finally{await write();}
}
