/** Theme VI: real CDP browser, disposable production fixtures only.
 * RGB samples avoid anti-aliasing; PNGs are captured by Chromium, never fabricated
 * from a plan. A production solver/renderer fixture is intentionally distinct
 * from the real game route (scope matrix). */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const artifact = '.test-artifacts/theme-vi-';
const stats = samples => {
  const sorted = [...samples].sort((a,b)=>a-b);
  return {median:(sorted[4]+sorted[5])/2,p95:sorted[Math.ceil(sorted.length*.95)-1],worst:sorted.at(-1)};
};

async function prepareProjectionFixture() {
  const [{resolveScheme},{resolveSurface},{compilePlan,applyPlan,clearPlan,bindRenderParts},{nextThemeSheetMetrics}]=await Promise.all([
    import('/src/engine/theme-next/scheme.ts'),import('/src/ui/presentation/next-surfaces.ts'),import('/src/ui/presentation/next-render-plan.ts'),import('/src/ui/presentation/next-theme-sheet.ts')
  ]);
  const color=hex=>({kind:'literal',hex});
  const solid=(hex)=>({kind:'solid',color:color(hex)});
  const schemes=new Map();
  const scheme=hex=>{
    if(!schemes.has(hex))schemes.set(hex,resolveScheme({local:{id:'proof/'+hex,revision:'test',palette:[],roles:{primary:color(hex)},surfaces:[],omitCanvasBase:false}}));
    return schemes.get(hex);
  };
  const metrics=()=>{
    const all=[...document.adoptedStyleSheets,...document.styleSheets];
    return {service:nextThemeSheetMetrics(document),adopted:document.adoptedStyleSheets.length,
      styleElements:document.querySelectorAll('style').length,
      rules:all.reduce((n,s)=>{try{return n+s.cssRules.length}catch{return n}},0),
      cssChars:all.reduce((n,s)=>{try{return n+[...s.cssRules].reduce((m,r)=>m+r.cssText.length,0)}catch{return n}},0),
      decorations:document.querySelectorAll('[data-next-decoration]').length};
  };
  function observe(){
    const cssom={insertRule:0,deleteRule:0,replace:0,replaceSync:0,ruleSetProperty:0,ruleRemoveProperty:0};
    const undos=[];
    for(const [proto,methods] of [[CSSStyleSheet.prototype,['insertRule','deleteRule','replace','replaceSync']],
      [CSSStyleDeclaration.prototype,['setProperty','removeProperty']]]){
      for(const method of methods){
        const original=proto[method];
        if(typeof original!=='function')continue;
        proto[method]=function(...args){
          if(proto===CSSStyleSheet.prototype)cssom[method]++;
          else if(this.parentRule)cssom[method==='setProperty'?'ruleSetProperty':'ruleRemoveProperty']++;
          return original.apply(this,args);
        };
        undos.push(()=>proto[method]=original);
      }
    }
    const records=[],mo=new MutationObserver(rows=>records.push(...rows));
    mo.observe(document.documentElement,{subtree:true,attributes:true,childList:true,characterData:true});
    return ()=>{records.push(...mo.takeRecords());mo.disconnect();undos.reverse().forEach(fn=>fn());
      return {cssom,dom:records.reduce((out,row)=>{const kind=row.type==='attributes'?row.attributeName:row.type;out[kind]=(out[kind]??0)+1;return out},{})};};
  }
  const fixture=document.createElement('section');
  fixture.style.cssText='position:fixed;z-index:100000;left:10px;top:120px;width:440px;height:280px;background:#fff;overflow:visible;';
  fixture.id='theme-vi-proof-fixture';document.body.append(fixture);
  const keep=document.createElement('style');keep.textContent='#theme-vi-proof-fixture .unrelated-proof-rule { color:rgb(1,2,3) }';document.head.append(keep);
  let mounts=[];
  function clear(){for(const row of mounts.reverse())clearPlan(row.host);mounts=[];fixture.replaceChildren();}
  function apply(host,plan,plans){applyPlan(host,plan,plans);mounts.push({host,plan});}
  const resolve=(hostId,instanceId,parent,root,base={},geometry={},state='default',viewId=parent?.key.viewId??'proof')=>
    resolveSurface({viewId,hostId,instanceId},parent,{hostId,base,geometry},state,{urlOf:()=>undefined,revision:'proof'},root);
  function makeRoot(name='one'){
    const root=document.createElement('div');
    root.style.cssText='position:relative;width:300px;height:220px;';
    fixture.append(root);
    const s=scheme('#267cba');
    const surface=resolve('global','fixture-root',undefined,s,{layers:[{paint:solid('#ffffff')}]}, {cornerRadius:0},'default',name);
    return {root,surface,scheme:s,plan:compilePlan(surface)};
  }
  async function scale(count,kind='shared'){
    clear();
    const baseline=metrics();const unobserve=observe();const start=performance.now();
    const {root,surface,scheme:s,plan}=makeRoot();
    root.style.display='grid';root.style.gridTemplateColumns='repeat(10,1fr)';root.style.overflow='auto';
    const plans=new Map([[root,plan]]),rows=[],schemesSeen=new Set();let preExistingInline=0;
    for(let i=0;i<count;i++){
      const el=document.createElement('button');el.className='mini-action presentation-host-target';el.dataset.themeHostId='header.button';el.textContent='x';
      root.append(el);
      const patch=kind==='single-values'?{roles:{text:color('#'+((i%16)*256+(Math.floor(i/16)%16)*16+Math.floor(i/256)).toString(16).padStart(6,'0'))}}:{};
      const active=kind==='ten-themes'?scheme('#'+(0x204040+(i%10)*0x10101).toString(16)):s;
      const resolved=resolveSurface({viewId:'one',hostId:'header.button',instanceId:'fixture/'+i},surface,
        {hostId:'header.button',base:{...patch,layers:[{paint:solid('#ffffff')}]}},'default',{urlOf:()=>undefined,revision:'proof'},active,active);
      schemesSeen.add(resolved.scheme);
      const p=bindRenderParts(compilePlan(resolved,{controlKind:'button'}),[],root);plans.set(el,p);rows.push({el,p,resolved});preExistingInline+=el.style.length;
    }
    const solvedMs=performance.now()-start;
    for(const [host,p] of plans)apply(host,p,plans);
    document.body.getBoundingClientRect();
    const commitMs=performance.now()-start;
    const snapshot=metrics(),writes=unobserve(),styles=rows.reduce((out,{el})=>{for(const k of Array.from(el.style)){out[k]=(out[k]??0)+1;}return out;},{});
    const unchangedStop=observe();
    for(const [host,p] of plans)applyPlan(host,p,plans);
    const unchanged=unchangedStop();
    const sample=rows.slice(0,12).map(({el,p,resolved})=>({key:p.key,primary:getComputedStyle(el).getPropertyValue('--ac-primary').trim(),color:getComputedStyle(el).color,
      expectedPrimary:p.vars['--ac-primary'],expectedBody:p.styles.color,vars:Object.keys(p.vars),styles:Object.keys(p.styles),inline:el.style.cssText,schemeIdentity:resolved.scheme===s}));
    const ownCount=rows.reduce((sum,{el})=>sum+el.style.length,0)-preExistingInline;
    clear();
    return {count,kind,baseline,snapshot,after:metrics(),schemes:schemesSeen.size,ownCount,writes,unchanged,styles,sample,solvedMs,commitMs,
      unrelated:keep.sheet?.cssRules.length===1};
  }
  function pixels(opacity,effect,negative=false){
    clear();
    const root=makeRoot();const host=document.createElement('div');host.className='theme-vi-proof-parent presentation-host-target';host.style.cssText='position:absolute;left:30px;top:20px;width:150px;height:140px;overflow:visible;';
    root.root.append(host);
    const surface=resolve('card','parent',root.surface,root.scheme,{opacity,layers:[
      {id:'base',paint:solid('#0000ff')},{id:'top',paint:solid('#ff0000'),opacity:.5,rotation:effect==='rotate'?8:0,scale:effect==='blur'||effect==='clip'?1.0001:1,blendMode:effect==='blend'?'screen':'normal'}
    ]},{cornerRadius:effect==='clip'?18:0,skewXDeg:effect==='rotate'?5:0,positioned:true});
    const own=document.createElement('span');own.className='theme-vi-proof-own';own.style.cssText='position:absolute;display:block;top:26px;left:24px;width:24px;height:24px;background:rgb(0,255,0);color:rgb(255,255,0);';host.append(own);
    const button=document.createElement('button');button.className='mini-action presentation-host-target';button.dataset.themeHostId='card.action';
    button.style.cssText='position:absolute;left:80px;top:72px;width:88px;height:42px;outline:4px solid rgb(255,128,0);border:none;';
    const inner=document.createElement('span');inner.dataset.nextInk='body';inner.textContent='Next';button.append(inner);host.append(button);
    const child=resolve('card.action','child',surface,root.scheme,{layers:[{paint:{kind:'empty'}}]}, {cornerRadius:0});
    const plans=new Map([[root.root,root.plan],[host,bindRenderParts(compilePlan(surface),[],root.root)],[button,bindRenderParts(compilePlan(child,{controlKind:'button'}),[{kind:'body',target:inner}],host)]]);
    for(const [el,p] of plans)apply(el,p,plans);
    const stack=[...host.children].find(x=>x.dataset.nextDecoration?.includes('@stack'));
    // Blur is intentionally the trusted component's own effect, not a new
    // authored field. The same production background member receives the effect.
    if(effect==='blur'&&stack)stack.style.filter='blur(3px)';
    if(effect==='clip'&&stack)stack.style.clipPath='inset(0 round 18px)';
    if(negative==='opacity'||negative===true)host.style.opacity='.4';
    if(negative==='blur'||negative===true)host.style.filter='blur(7px)';
    if(negative==='clip'||negative===true)host.style.overflow='hidden';
    const coord=(el,x,y)=>{const r=el.getBoundingClientRect();return [Math.round(r.x+x),Math.round(r.y+y)];};
    const expected=document.createElement('span');expected.style.color=plans.get(button).vars['--next-surface-body-ink'];
    return {opacity,effect,negative,expectedText:expected.style.color,stack:stack?getComputedStyle(stack).cssText:null,
      stackEffect:stack?{opacity:getComputedStyle(stack).opacity,filter:getComputedStyle(stack).filter,transform:getComputedStyle(stack).transform,clip:getComputedStyle(stack).clipPath}:null,
      own:getComputedStyle(own).backgroundColor,childText:getComputedStyle(inner).color,parentOpacity:getComputedStyle(host).opacity,
      backgroundExpected:effect==='blend'?[Math.round(255*(1-opacity/2)),Math.round(255*(1-opacity)),255]:
        [Math.round(255*(1-opacity/2)),Math.round(255*(1-opacity)),Math.round(255*(1-opacity/2))],
      points:{background:coord(host,65,65),transparentChild:coord(button,6,8),own:coord(own,12,12),ownEdge:coord(own,2,12),focusOutside:coord(button,90,21)}};
  }
  async function independentViews(fallback=false){
    clear();
    let frame,doc=document;
    if(fallback){
      frame=document.createElement('iframe');frame.style.cssText='width:1px;height:1px;position:absolute;left:-100px';document.body.append(frame);
      doc=frame.contentDocument;
      // Simulate a browser without constructable stylesheets, in a fresh Document.
      // Own manager must not confuse this with the parent Document's sheet.
      Object.defineProperty(doc,'adoptedStyleSheets',{configurable:true,value:undefined});
    }
    const ownStyle=doc.createElement('style');ownStyle.textContent='.theme-vi-unrelated{color:red}';doc.head.append(ownStyle);
    const read=()=>({service:nextThemeSheetMetrics(doc),adopted:doc.adoptedStyleSheets?.length??0,styleElements:doc.querySelectorAll('style').length,unrelated:ownStyle.sheet.cssRules.length});
    let sentinel;
    if(!fallback){sentinel=new doc.defaultView.CSSStyleSheet();sentinel.replaceSync('.theme-vi-unrelated-adopted{color:red}');doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sentinel];}
    const baseline=read();
    const hosts=['viewport1','viewport2'].map((name,i)=>{
      const host=doc.createElement('div');doc.body.append(host);
      const s=scheme(i?'#b52840':'#267cba');
      const surface=resolve('global','root',undefined,s,{layers:[{paint:solid('#ffffff')}]},{},'default',name);
      return {host,plan:compilePlan(surface)};
    });
    for(const {host,plan} of hosts)applyPlan(host,plan,new Map([[host,plan]]));
    const during=read();
    const actual=hosts.map(({host})=>doc.defaultView.getComputedStyle(host).getPropertyValue('--ac-primary').trim());
    clearPlan(hosts[0].host);hosts[0].host.remove();
    const retained={...read(),primary:doc.defaultView.getComputedStyle(hosts[1].host).getPropertyValue('--ac-primary').trim()};
    clearPlan(hosts[1].host);hosts[1].host.remove();
    const after=read(),sentinelRetained=!sentinel||doc.adoptedStyleSheets.includes(sentinel);if(sentinel)doc.adoptedStyleSheets=doc.adoptedStyleSheets.filter(x=>x!==sentinel);ownStyle.remove();frame?.remove();
    return {fallback,baseline,during,actual,retained,after,sentinelRetained};
  }
  globalThis.themeVIProjection={scale,pixels,metrics,independentViews,clear,finish:()=>{clear();keep.remove();fixture.remove();delete globalThis.themeVIProjection;}};
}

export async function runThemeControlProof(api) {
  const {evaluate,send,watched,wait,clickVisible}=api;
  const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),browser:await evaluate('({ua:navigator.userAgent,viewport:[innerWidth,innerHeight],devicePixelRatio})'),packSources:await evaluate('[...__ui.host.packs.getRunningPackSources()].map(x=>({modName:x.modName,version:x.version}))'),
    fixture:'Production Scheme, resolveSurface, compilePlan and DOM bridge; independent of persistent data. Fixture-only blur/clip and negative ancestor are not author configuration.',
    scale:[],pixels:[],views:[],passed:false};
  // Enable the actual Next CSS on the normal /game entry rather than testing
  // an alternate imported CSS file or patching away Legacy rules.
  if(!await evaluate('__ui.nextTheme')){
    await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');
    await clickVisible('.theme-lab [data-pipeline=next]');
    await wait(()=>evaluate('__ui.nextTheme'),'Next gate');
    await clickVisible('.theme-lab [data-close]');
  }
  await evaluate('void __ui.commands.stop()');
  await evaluate('('+prepareProjectionFixture.toString()+')()');
  const samplePng=async(row,label)=>{
    const {data}=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(artifact+label+'.png',Buffer.from(data,'base64'));
    const points=JSON.stringify(row.points);
    const colors=await evaluate(`(async()=>{
      const image=new Image();image.src='data:image/png;base64,'+${JSON.stringify(data)};await image.decode();
      const cv=document.createElement('canvas');cv.width=image.width;cv.height=image.height;const ctx=cv.getContext('2d');ctx.drawImage(image,0,0);
      const convert=([x,y])=>[...ctx.getImageData(Math.round(x*image.width/innerWidth),Math.round(y*image.height/innerHeight),1,1).data].slice(0,3);
      return Object.fromEntries(Object.entries(${points}).map(([name,p])=>[name,convert(p)]));
    })()`);
    return {...row,colors,screenshot:artifact+label+'.png'};
  };
  const near=(actual,expected,tolerance=4)=>Array.isArray(actual)&&actual.every((v,i)=>Math.abs(v-expected[i])<=tolerance);
  try{
    for(const [count,kind] of [[1,'shared'],[100,'shared'],[1000,'shared'],[1000,'ten-themes'],[1000,'single-values']]){
      const row=await evaluate(`themeVIProjection.scale(${count},${JSON.stringify(kind)})`);
      report.scale.push(row);console.log('Theme VI CSSOM',count,kind,row.schemes,row.ownCount,row.baseline.service,row.snapshot.service);
      assert.ok(row.unrelated,'unrelated style removed');
      for(const sample of row.sample)assert.equal(sample.primary,sample.expectedPrimary,'CSSOM rule did not deliver effective value');
      assert.equal(row.after.rules,row.baseline.rules,'CSS rule leaked after clear');
      assert.equal(row.after.adopted,row.baseline.adopted,'adopted sheets leaked');
      assert.equal(row.after.styleElements,row.baseline.styleElements,'managed style leaked');
      assert.equal(row.after.decorations,row.baseline.decorations,'decor leaked');
      assert.deepEqual(Object.values(row.unchanged.cssom),[0,0,0,0,0,0],'unchanged plan CSSOM mutation');
      if(kind==='shared'){assert.equal(row.schemes,1,'ordinary schemes not shared');assert.equal(row.ownCount,0,'ordinary control inline theme writes');}
      if(kind==='ten-themes'){assert.equal(row.schemes,10,'duplicate local scheme per instance');}
    }
    const shared=report.scale.filter(row=>row.kind==='shared');
    const growth=row=>row.snapshot.rules-row.baseline.rules;
    assert.ok(growth(shared[2])<=growth(shared[0])+10,'one shared theme creates rules per host');
    assert.ok(growth(report.scale[3])<=growth(shared[0])+100,'ten themed groups expand per-instance rules');
    assert.ok(report.scale[4].ownCount<=3000,'one explicit local value copies whole declarations inline');
    assert.ok(report.scale[4].snapshot.service.declarations-report.scale[4].baseline.service.declarations<32000,'single value diff expands complete scheme per instance');
    for(const fallback of [false,true]){
      const row=await evaluate('themeVIProjection.independentViews('+fallback+')');
      report.views.push(row);
      assert.ok(row.actual.every(Boolean),'views lost colors');
      assert.notEqual(row.actual[0],row.actual[1],'independent roots contaminated');
      assert.equal(row.retained.primary,row.actual[1],'disposing one view cleared the other');
      assert.equal(row.after.styleElements,row.baseline.styleElements,'style fallback resource leaked');
      assert.equal(row.after.adopted,row.baseline.adopted,'adopted resource leaked');
      assert.equal(row.after.unrelated,1,'other style removed');
      assert.ok(row.sentinelRetained,'unrelated adopted sheet removed');
      if(fallback)assert.equal(row.during.service.mode,'style','fallback did not use managed style element');
      else assert.equal(row.during.service.mode,'adopted','constructable stylesheet not used');
    }
    for(const opacity of [0,.4,1]){
      for(const effect of ['normal','blur','clip','rotate','blend']){
        const row=await samplePng(await evaluate(`themeVIProjection.pixels(${opacity},${JSON.stringify(effect)})`),'pixels-'+opacity+'-'+effect);
        report.pixels.push(row);
        assert.ok(near(row.colors.own,[0,255,0]),'opaque self-rendering faded '+JSON.stringify(row));
        assert.ok(near(row.colors.ownEdge,[0,255,0]),'opaque self-rendering blurred '+JSON.stringify(row));
        assert.ok(near(row.colors.focusOutside,[255,128,0]),'focus outline clipped '+JSON.stringify(row));
        assert.equal(row.childText,row.expectedText,'normal child text ink changed or not consumed');
        {
          assert.ok(near(row.colors.background,row.backgroundExpected),'background compositing '+JSON.stringify(row));
          assert.ok(near(row.colors.transparentChild,row.backgroundExpected),'transparent child backing '+JSON.stringify(row));
        }
        if(opacity>0&&effect==='blur')assert.equal(row.stackEffect?.filter,'blur(3px)','blur did not actually reach isolated background');
        if(opacity>0&&effect==='clip')assert.notEqual(row.stackEffect?.clip,'none','clip not applied to separate backing');
        if(opacity>0&&effect==='rotate')assert.ok(row.stackEffect?.transform&&row.stackEffect.transform!=='none','transform not applied to separate backing');
        if(opacity===0)assert.ok(near(row.colors.background,[255,255,255]),'transparent group did not reveal backing '+JSON.stringify(row));
      }
    }
    for(const negative of ['opacity','blur','clip']){
      const row=await samplePng(await evaluate(`themeVIProjection.pixels(.4,'clip',${JSON.stringify(negative)})`),'pixels-negative-'+negative);
      report.pixels.push(row);
      if(negative==='opacity')assert.ok(!near(row.colors.own,[0,255,0]),'wrong ancestor opacity not detected by actual pixels');
      if(negative==='blur')assert.ok(!near(row.colors.ownEdge,[0,255,0]),'wrong ancestor blur not detected by actual pixels');
      if(negative==='clip')assert.ok(!near(row.colors.focusOutside,[255,128,0]),'wrong ancestor clip not detected by actual pixels');
    }
    assert.equal(watched.filter(row=>row.exceptionDetails).length,0);
    report.passed=true;
  }catch(error){report.error=String(error);throw error;}
  finally{
    await evaluate('themeVIProjection.finish()').catch(()=>{});
    await writeFile(artifact+'controls.json',JSON.stringify(report,null,2));
  }
}
