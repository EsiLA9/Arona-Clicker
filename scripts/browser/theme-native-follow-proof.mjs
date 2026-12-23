/** Real native pointer proof for ordinary precomputed follow, existing fixed-own
 * and authored dynamic buttons. The isolated clone only changes declarations;
 * it mounts the production controller, real topbar SVG and facility action. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';

const palette='#theme-palette-btn';
const own='[data-open-spot-gacha="base:spot:credit_printer"]';
const normal='[data-theme-host-id="header.button"]';
const frame=()=>new Promise(r=>setTimeout(r,220));
const settle=async api=>{await api.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await frame();};

async function mountCase(plain){
  const [{defaultDatapack},{GameInstance},{UIController}]=await Promise.all([
    import('/src/arona-clicker/content/default-datapack.ts'),
    import('/src/arona-clicker/runtime/runtime-game-instance.ts'),
    import('/src/ui/controller/controller.ts')
  ]);
  const previous=globalThis.__nativeFollowProof;
  if(previous){previous.ctrl.destroy();previous.game.dispose();}else __ui.destroy();
  const root=document.querySelector('#app');root.replaceChildren();
  const base=structuredClone(defaultDatapack);
  // Office's original header is an authored rounded parallelogram with gradient
  // layers/stroke. A plain author scene contains no header-button override.
  if(plain){
    function clear(node){
      if(!node||typeof node!=='object')return;
      if(Array.isArray(node.presentation?.hosts))node.presentation.hosts=node.presentation.hosts.filter(row=>row.id!=='header.button');
      for(const value of Object.values(node))clear(value);
    }
    clear(base);
  }
  const spot='base:spot:credit_printer';
  const target=base.spots.find(row=>row.id===spot);
  const theme={presentation:{hosts:[{id:'card',paintPolicy:{mode:'own',reach:'group'},layers:[{id:'picture',kind:'image',value:'base:background(pic):hoshino',opacity:.5}]}]}};
  target.theme=theme;if(target.presentation?.default)target.presentation.default.theme=theme;
  const game=new GameInstance();game.init([base]);game.inits.startNewGame('base:init:schale_office');
  game.storyService.resetPlayback();game.mutations.changeResource('base:resource:credit',1000,'adjustment');
  game.mutations.setSpotLevel(spot,1);game.mutations.addEnhancement('base:enhancement:user-theme-editor');
  const ctrl=new UIController(game,root);ctrl.mount();ctrl.commands.stop();ctrl.render();
  globalThis.__nativeFollowProof={game,ctrl};
  return {base:base.name,version:base.version,plain};
}
async function beginMeasurement(session,selector){
  const el=document.querySelector(selector),other=[...document.querySelectorAll('[data-theme-host-id="header.button"]')].find(n=>n!==el&&!n.matches(':hover')&&!n.contains(el));
  const records=[];
  const observer=new MutationObserver(rows=>records.push(...rows));observer.observe(document.documentElement,{subtree:true,attributes:true,childList:true});
  const cssom={insertRule:0,deleteRule:0,replace:0,replaceSync:0,setProperty:0,removeProperty:0},restore=[];
  for(const [proto,names] of [[CSSStyleSheet.prototype,['insertRule','deleteRule','replace','replaceSync']],[CSSStyleDeclaration.prototype,['setProperty','removeProperty']]]){
    for(const name of names){
      const original=proto[name];if(typeof original!=='function')continue;
      proto[name]=function(...args){if(proto===CSSStyleSheet.prototype||this.parentRule)cssom[name]++;return original.apply(this,args);};
      restore.push(()=>{proto[name]=original});
    }
  }
  const colorOf=n=>n?{color:getComputedStyle(n).color,background:getComputedStyle(n).backgroundColor,border:getComputedStyle(n).borderTopColor}:null;
  const oldOther=colorOf(other),work={...session.work};
  globalThis.__nativeFollowMeasurement={
    finish(){
      records.push(...observer.takeRecords());observer.disconnect();restore.reverse().forEach(fn=>fn());
      const delta=Object.fromEntries(Object.entries(work).map(([k,v])=>[k,session.work[k]-v]));
      const themeRow=r=>r.type==='attributes'&&(r.attributeName.startsWith('data-next-')||r.attributeName==='style'&&r.target.closest?.('[data-next-surface],[data-next-drawn-part]'))||
        r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n instanceof Element&&n.matches('[data-next-decoration]'));
      return {work:delta,cssom,themeWrites:records.filter(themeRow).length,allMutations:records.length,
        unrelatedTheme:other?records.filter(r=>themeRow(r)&&(r.target===other||other.contains(r.target))).length:0,oldOther,other:colorOf(other)};
    }
  };
}
/** Read the authorized edge, not the bounding box when Next paints a skewed shape.
 * The decision is based on the committed plan's intended shape and permissions;
 * a missing/misaligned decoration can never be treated as a successful host edge. */
export function readVisibleControlEdge(el,plan){
  const cs=getComputedStyle(el);
  const normalize=value=>{const temp=document.createElement('span');temp.style.color=value??'';return temp.style.color==='transparent'?'rgba(0, 0, 0, 0)':temp.style.color;};
  const host={actual:cs.borderTopColor,width:cs.borderTopWidth,style:cs.borderTopStyle,shadow:cs.boxShadow};
  const ink=normalize(plan?.vars['--next-surface-edge-ink']);
  const stackPlan=plan?.children.find(row=>row.layerId==='@stack');
  const skew=Number(stackPlan?.styles.transform?.match(/^skewX\(([-+.\d]+)deg\)$/)?.[1]??0);
  const transferred=skew!==0&&plan?.authority?.kind==='surface'&&plan.authority.parts.includes('edge');
  if(!transferred)return {source:'host',...host,ink};
  const strokePlan=plan.children.find(row=>row.layerId==='@stroke'&&row.kind==='stroke');
  const matching=id=>Array.from(el.children).filter(node=>{
    try{return JSON.parse(node.getAttribute('data-next-decoration')||'null')?.[0]===id;}catch{return false;}
  });
  const strokes=matching('@stroke'),stacks=matching('@stack');
  const stroke=strokes[0],stack=stacks[0],style=stroke&&getComputedStyle(stroke);
  const planned=strokePlan?.styles??{};
  const fallback=(planned.border??planned['border-color']??'').includes('var(--next-surface-edge-ink)');
  const temp=document.createElement('span');
  if(planned.border)temp.style.border=planned.border;
  if(planned['border-color'])temp.style.borderColor=planned['border-color'];
  const expected=fallback?ink:normalize(temp.style.borderTopColor||temp.style.borderColor);
  const box=stroke?.getBoundingClientRect();
  return {source:fallback?'functional-stroke':'author-stroke',actual:style?.borderTopColor,width:style?.borderTopWidth,
    style:style?.borderTopStyle,ink,expected,host,hostEdges:[cs.borderTopColor,cs.borderRightColor,cs.borderBottomColor,cs.borderLeftColor],
    strokeCount:strokes.length,stackCount:stacks.length,strokeTransform:style?.transform,stackTransform:stack&&getComputedStyle(stack).transform,
    opacity:style?.opacity,expectedOpacity:planned.opacity??'1',pointerEvents:style?.pointerEvents,
    visible:!!box&&box.width>0&&box.height>0&&stroke.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),
    shadow:style?.boxShadow,plate:normalize(plan.vars['--next-surface-edge-plate'])};
}
export function assertVisibleControlEdge(edge){
  assert.ok(edge?.ink,'missing functional edge declaration');
  if(edge.source==='host'){
    assert.equal(edge.actual,edge.ink,'real host state edge differs from committed ink');
    assert.ok(parseFloat(edge.width)>0&&edge.style!=='none','real button lost its template edge');
    return;
  }
  assert.equal(edge.strokeCount,1,'skewed surface must own exactly one visible outline');
  assert.equal(edge.stackCount,1,'skewed fill is missing');
  assert.ok(edge.visible&&edge.pointerEvents==='none','transferred stroke must be visible and pointer-inert');
  assert.ok(edge.expected&&edge.actual===edge.expected,'actual transferred outline does not match its authorized paint');
  assert.ok(parseFloat(edge.width)>0&&edge.style!=='none','transferred button edge lost its width/style');
  assert.deepEqual(edge.hostEdges,Array(4).fill('rgba(0, 0, 0, 0)'),'rectangular host still has a visible edge');
  assert.equal(edge.host.shadow,'none','rectangular host still has a visible edge shadow');
  assert.equal(edge.strokeTransform,edge.stackTransform,'stroke and fill have different silhouette');
  assert.notEqual(edge.strokeTransform,'none','transferred stroke is not actually skewed');
  assert.equal(edge.opacity,edge.expectedOpacity,'stroke opacity does not match plan');
  if(edge.source==='functional-stroke'){
    assert.equal(edge.expected,edge.ink,'fallback stroke did not use functional ink');
    assert.equal(edge.width,edge.host.width,'fallback stroke changed template width');
    assert.equal(edge.style,edge.host.style,'fallback stroke changed template style');
  }
  if(edge.plate){
    assert.match(edge.shadow,/inset/,'functional protection did not follow the outline');
    assert.ok(edge.shadow.includes(edge.plate),'functional protection color differs');
  }
}
function readControl(session,selector,readEdge){
  const el=document.querySelector(selector),body=el.querySelector('[data-next-ink=body]'),icon=el.querySelector('[data-next-ink=icon]'),path=icon?.querySelector('path');
  const r=session.receipt(el),plan=r?.effectivePlan??r?.plan;
  const normalize=x=>{const a=document.createElement('span');a.style.color=x??'';return a.style.color==='transparent'?'rgba(0, 0, 0, 0)':a.style.color};
  const style=getComputedStyle(el),edge=readEdge(el,plan);
  const roles={};
  for(const name of ['body','muted','icon','edge']){
    const anchor=name==='edge'?el:el.querySelector('[data-next-ink="'+name+'"]');
    roles[name]={ink:normalize(plan?.vars['--next-surface-'+name+'-ink']),plate:normalize(plan?.vars['--next-surface-'+name+'-plate']),
      actual:anchor?(name==='edge'?edge.actual:getComputedStyle(anchor).color):undefined,
      actualPlate:anchor&&name!=='edge'?getComputedStyle(anchor).backgroundColor:undefined};
  }
  return {identity:r?.control?.key,hasOutput:r?.hasOutput,driver:r?.stateDriver,mode:r?.ownership?.mode,current:r?.currentState,committed:r?.committedState,
    effective:plan?.attrs['data-next-surface-state'],hover:el.matches(':hover'),cssNative:el.hasAttribute('data-next-native-follow'),
    committedVars:Object.keys(r?.plan?.vars??{}),committedStyles:Object.keys(r?.plan?.styles??{}),roles,edge,
    background:style.backgroundColor,expectedBackground:normalize(plan?.styles['background-color']),path:path?getComputedStyle(path).fill:undefined,
    opacity:style.opacity,expectedOpacity:el.matches('.toolbar-button:disabled')?'0.4':'1',writesOpacity:Object.hasOwn(plan?.styles??{},'opacity'),fingerprint:r?.plan?.fingerprint};
}
const zeroTheme=(m)=>{assert.ok(Object.values(m.work).every(v=>v===0),JSON.stringify(m));assert.ok(Object.values(m.cssom).every(v=>v===0),JSON.stringify(m));assert.equal(m.themeWrites,0,JSON.stringify(m));assert.equal(m.unrelatedTheme,0);assert.deepEqual(m.other,m.oldOther);};
const assertFollowPaint=(r)=>{
  assert.equal(r.mode,'follow');assert.equal(r.effective,r.current,'current state receipt differs');
  assert.ok(r.roles.body.ink&&r.roles.icon.ink&&r.roles.edge.ink);
  for(const [name,row] of Object.entries(r.roles)){
    if(name==='edge')assertVisibleControlEdge(r.edge);
    else if(row.actual!==undefined)assert.equal(row.actual,row.ink,name+' state ink differs');
    if(name!=='edge'&&row.plate&&row.actualPlate!==undefined)assert.equal(row.actualPlate,row.plate,name+' protection plate differs');
  }
  if(r.path!==undefined)assert.equal(r.path,r.roles.icon.ink,'real SVG path ink differs');
  if(r.expectedBackground)assert.equal(r.background,r.expectedBackground,'state background differs');
  assert.equal(r.writesOpacity,false,'theme must not override product button opacity');assert.equal(r.opacity,r.expectedOpacity);
};
async function measurePointer(api,session,selector,inside){
  const {evaluate,send}=api;
  // Scroll before observation to isolate pointer state change from layout/scroll.
  const point=inside?await evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});n.scrollIntoView({block:'nearest',inline:'nearest'});const b=n.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`):{x:4,y:4};
  await evaluate('('+beginMeasurement.toString()+')('+session+','+JSON.stringify(selector)+')');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
  await settle(api);
  const measured=await evaluate('(()=>{const value=__nativeFollowMeasurement.finish();delete globalThis.__nativeFollowMeasurement;return value;})()');
  const state=await evaluate('('+readControl.toString()+')('+session+','+JSON.stringify(selector)+',('+readVisibleControlEdge.toString()+'))');
  assert.equal(state.hover,inside,'pointer did not reach expected control');return {state,measured};
}

/** Also used by imported sample verification, which has an adopted game
 * instead of the isolated clone. The caller must already be in Next. */
export async function verifyNativeFollowButton(api,session='__ui.themeSession',selector=palette){
  await api.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:4,y:4});await settle(api);
  const initial=await api.evaluate('('+readControl.toString()+')('+session+','+JSON.stringify(selector)+',('+readVisibleControlEdge.toString()+'))');
  assert.ok(initial.identity&&initial.hasOutput&&initial.cssNative,'plain actual button must carry native painter');
  assert.equal(initial.driver,'native-css');assert.equal(initial.committed,'default');assertFollowPaint(initial);
  const hover=await measurePointer(api,session,selector,true);zeroTheme(hover.measured);assert.equal(hover.state.current,'hover');assertFollowPaint(hover.state);
  const released=await measurePointer(api,session,selector,false);zeroTheme(released.measured);assertFollowPaint(released.state);assert.equal(released.state.current,initial.current);
  assert.equal(hover.state.fingerprint,initial.fingerprint);assert.equal(released.state.fingerprint,initial.fingerprint);
  assert.notEqual(hover.state.background,initial.background,'actual native hover fill must differ');assert.equal(released.state.background,initial.background);
  return {initial,hover,released};
}

export async function runNativeFollowProof(api){
  const {evaluate,send,clickVisible,wait}=api;
  const session='__nativeFollowProof.ctrl.themeSession',read=selector=>evaluate('('+readControl.toString()+')('+session+','+JSON.stringify(selector)+',('+readVisibleControlEdge.toString()+'))');
  const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    browser:(await send('Browser.getVersion')).product,viewport:await evaluate('({w:innerWidth,h:innerHeight,dpr:devicePixelRatio})'),passed:false};
  const snapshot=async name=>{const file='.test-artifacts/0746-native-'+name+'.png';await writeFile(file,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));return file;};
  async function openNext(){
    if(!await evaluate('__nativeFollowProof.ctrl.nextTheme')){
      await clickVisible(palette);await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');
      await wait(()=>evaluate('__nativeFollowProof.ctrl.nextTheme'),'Next pipeline not available');
      await clickVisible('.theme-lab [data-close]');
    }
    if(await evaluate("!!document.querySelector('[data-theme-float].open [data-theme-float-close]')"))await clickVisible('[data-theme-float].open [data-theme-float-close]');
    await settle(api);
  }
  try{
    report.plainCase=await evaluate('('+mountCase.toString()+')(true)');await openNext();
    report.ordinary=await verifyNativeFollowButton(api,session);
    report.ordinary.screenshot=await snapshot('ordinary');
    // Business state flags select CSS tables without scheduling theme work.
    const over=await measurePointer(api,session,palette,true);zeroTheme(over.measured);
    const old=await evaluate(`(()=>{const button=document.querySelector(${JSON.stringify(palette)});return {theme:button.getAttribute('data-theme-state'),disabled:button.disabled}})()`);
    const set=async (theme,disabled)=>{
      await evaluate('('+beginMeasurement.toString()+')('+session+','+JSON.stringify(palette)+')');
      await evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(palette)});n.dataset.themeState=${JSON.stringify(theme)};n.disabled=${JSON.stringify(disabled)};})()`);
      await settle(api);
      const measured=await evaluate('(()=>{const result=__nativeFollowMeasurement.finish();delete globalThis.__nativeFollowMeasurement;return result;})()');
      const state=await read(palette);zeroTheme(measured);assertFollowPaint(state);return {state,measured};
    };
    report.active=await set('active',false);assert.equal(report.active.state.current,'active');
    report.disabled=await set('active',true);assert.equal(report.disabled.state.current,'disabled');
    await evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(palette)});n.disabled=${JSON.stringify(old.disabled)};const state=${JSON.stringify(old.theme)};if(state===null)n.removeAttribute('data-theme-state');else n.dataset.themeState=state;})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:4,y:4});await settle(api);
    await evaluate(`(async()=>{const {defaultRecipe}=await import('/src/engine/theme-next/recipe-params.ts');__nativeFollowProof.ctrl.requestThemeRecipe(defaultRecipe,[{id:'proof-new',role:'primary',color:{kind:'literal',hex:'#b52840'}}]);})()`);
    await settle(api);report.recolored=await verifyNativeFollowButton(api,session);
    assert.notEqual(report.recolored.initial.fingerprint,report.ordinary.initial.fingerprint,'replace color must rebuild state values');
    await evaluate('__nativeFollowProof.ctrl.render()');await settle(api);report.rebuilt=await verifyNativeFollowButton(api,session);
    if(!await evaluate('!!document.querySelector('+JSON.stringify(own)+')'))await clickVisible('[data-column-action="tools:spot"]');
    await wait(()=>evaluate('!!document.querySelector('+JSON.stringify(own)+')'),'owned action missing');
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:4,y:4});await settle(api);
    const ownBefore=await read(own);assert.equal(ownBefore.mode,'own');assert.equal(ownBefore.driver,'native-css');
    assert.deepEqual(ownBefore.committedVars,[]);assert.deepEqual(ownBefore.committedStyles,[]);
    const ownHover=await measurePointer(api,session,own,true);zeroTheme(ownHover.measured);
    const ownScreenshot=await snapshot('fixed-own');
    const ownAfter=await measurePointer(api,session,own,false);zeroTheme(ownAfter.measured);
    assert.equal(ownHover.state.current,'hover');assert.equal(ownHover.state.committed,ownBefore.committed);
    assert.notEqual(ownHover.state.background,ownBefore.background,'fixed painter did not produce hover feedback');assert.equal(ownAfter.state.background,ownBefore.background);
    report.fixedOwn={before:ownBefore,hover:ownHover,after:ownAfter,screenshot:ownScreenshot};
    report.authoredCase=await evaluate('('+mountCase.toString()+')(false)');await openNext();
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:4,y:4});await settle(api);
    const dynamicBefore=await read(palette);assert.equal(dynamicBefore.driver,'theme');assert.equal(dynamicBefore.cssNative,false);assertFollowPaint(dynamicBefore);
    const dynamicHover=await measurePointer(api,session,palette,true);assert.equal(dynamicHover.state.current,'hover');assertFollowPaint(dynamicHover.state);
    const dynamicScreenshot=await snapshot('dynamic');
    const dynamicAfter=await measurePointer(api,session,palette,false);assertFollowPaint(dynamicAfter.state);
    for(const row of [dynamicHover,dynamicAfter]){
      assert.equal(row.measured.work.full,0);assert.ok(row.measured.work.scheduled>0&&row.measured.work.solved>0&&row.measured.work.committed>0,JSON.stringify(row.measured));
      assert.equal(row.measured.unrelatedTheme,0);assert.deepEqual(row.measured.other,row.measured.oldOther);
    }
    report.dynamic={before:dynamicBefore,hover:dynamicHover,after:dynamicAfter,screenshot:dynamicScreenshot};
    report.passed=true;
  }catch(error){
    report.error=String(error);report.page=await evaluate(`(()=>({
      text:document.body.innerText.slice(0,3000),next:globalThis.__nativeFollowProof?.ctrl.nextTheme,
      controls:[...document.querySelectorAll('#theme-palette-btn,[data-theme-float],[data-theme-lab]')].map(el=>{
        const style=getComputedStyle(el),r=el.getBoundingClientRect();
        return {html:el.outerHTML.slice(0,500),display:style.display,visibility:style.visibility,opacity:style.opacity,box:[r.x,r.y,r.width,r.height],
          hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML?.slice(0,300)};
      })
    }))()`).catch(()=>null);
    await snapshot('failure').catch(()=>{});throw error;
  }
  finally{
    await evaluate('(()=>{globalThis.__nativeFollowMeasurement?.finish();delete globalThis.__nativeFollowMeasurement;const p=globalThis.__nativeFollowProof;if(p){p.ctrl.destroy();p.game.dispose();delete globalThis.__nativeFollowProof;}})()').catch(()=>{});
    await writeFile('.test-artifacts/0746-native-follow-proof.json',JSON.stringify(report,null,2));
  }
}