import {enterOffice} from './editor-theme-proof.mjs';
import assert from 'node:assert/strict';

// Only the isolated browser instance is fault-injected. Keep the same open lab.
async function transactions(){
  const c=__ui, tool=c.themeTool, session=c.themeSession, root=document.documentElement;
  const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  // An unchanged refresh is intentionally a no-op. Exercise rollback only when
  // an actual changed recipe reaches publication and editor synchronization.
  const recipe=(await import('/src/engine/theme-next/recipe-params.ts')).defaultRecipe;
  const change=()=>session.setRecipe({...recipe,chroma:recipe.chroma+.05});
  const button=mode=>tool.panel.querySelector('[data-pipeline='+mode+']');
  const read=()=>({
    next:c.nextTheme,flag:root.hasAttribute('data-theme-next'),source:c.themeSource,
    label:tool.panel.querySelector('[data-source]').textContent,
    selected:tool.panel.querySelector('[aria-pressed=true][data-pipeline]')?.dataset.pipeline,
    disabled:button('next').disabled||button('legacy').disabled,
    surfaces:document.querySelectorAll('[data-next-surface]').length,
    decorations:document.querySelectorAll('[data-next-decoration]').length,
    canvases:document.querySelectorAll('#ui-background-layer').length,
    epoch:session.receipt(root)?.epoch,primary:getComputedStyle(root).getPropertyValue('--ac-primary').trim(),
    diagnostics:session.receipt(root)?.diagnostics.map(x=>x.id)
  });
  const result=[];
  async function fault(name,action,install){
    const before=read(),canvas=document.querySelector('#ui-background-layer');
    const undo=install();
    let reason='';
    try{await action();}catch(e){reason=String(e);}finally{undo();}
    await settle();
    const after=read();
    if(!reason)reason=tool.panel.querySelector('[data-error]').textContent;
    if(!reason.includes('injected-'+name)||JSON.stringify(before)!==JSON.stringify(after)||canvas!==document.querySelector('#ui-background-layer')){
      throw Error(JSON.stringify({name,reason,before,after,canvas:canvas===document.querySelector('#ui-background-layer')}));
    }
    result.push({name,reason,after});
  }
  function failPublication(name){
    const publish=tool.publish;
    tool.publish=function(...args){publish.apply(this,args);throw Error('injected-'+name)};
    return ()=>{tool.publish=publish};
  }
  const click=async mode=>{button(mode).click();await Promise.resolve()};
  await settle();
  const fields=['color','background-color','border-radius','box-decoration-break'];
  const values=el=>fields.map(k=>[el.style.getPropertyValue(k),el.style.getPropertyPriority(k),getComputedStyle(el).getPropertyValue(k)]);
  const originals=new Map([...c.root.querySelectorAll('[data-next-ink]')].map(el=>[el,values(el)]));
  await fault('enter',()=>click('next'),()=>failPublication('enter'));
  for(let i=0;i<2;i++){
    await click('next');await settle();
    if(!c.nextTheme||read().selected!=='next')throw Error('retry failed');
    if(!i){
      await fault('refresh',change,()=>failPublication('refresh'));
      await fault('editor',change,()=>{
        const publish=tool.publish,active=c.activeEditorTheme;
        tool.publish=function(...args){
          publish.apply(this,args);
          c.activeEditorTheme=()=>({get label(){throw Error('injected-editor')}});
        };
        return ()=>{c.activeEditorTheme=active;tool.publish=publish};
      });
      await fault('return',()=>click('legacy'),()=>failPublication('return'));
    }
    await click('legacy');await settle();
    if(c.nextTheme||read().selected!=='legacy'||session.receipt(root))throw Error('return failed');
    for(const [el,original] of originals){
      if(el.isConnected&&JSON.stringify(values(el))!==JSON.stringify(original))throw Error('ink leak '+el.outerHTML.slice(0,130)+' '+JSON.stringify([original,values(el)]));
    }
  }
  return {result,anchors:originals.size};
}
export async function verifyThemeTransactions({evaluate}){
  const running=await evaluate(`(()=>{
    const style=document.createElement('style');style.id='proof-transitions';
    style.textContent='#app *,#app *::before,#app *::after{transition:none!important}';
    document.head.append(style);return __ui.game.running;
  })()`);
  if(running)await evaluate('void __ui.commands.stop()');
  let result;
  try{result=await evaluate('('+transactions.toString()+')()');}
  finally{
    await evaluate("document.querySelector('#proof-transitions').remove()");
    if(running)await evaluate('void __ui.commands.start()');
  }
  assert.equal(result.result.length,4);
  assert.ok(result.anchors>0);
  return result;
}

async function controls(){
  const [{resolveScheme},{resolveSurface},{compilePlan,applyPlan,clearPlan,bindRenderParts},{renderHeaderButton}]=await Promise.all([
    import('/src/engine/theme-next/scheme.ts'),import('/src/ui/presentation/next-surfaces.ts'),import('/src/ui/presentation/next-render-plan.ts'),import('/src/ui/components/shared/header.ts')
  ]);
  const original=document.querySelector('#theme-palette-btn');
  // Use a freshly rendered product template, not a clone carrying another
  // live writer's markers, part leases or cached CSS rule references.
  const fragment=document.createElement('template');
  fragment.innerHTML=renderHeaderButton(__ui.themeSession.context(),{content:'测试 <span data-next-ink="icon"><svg class="palette-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Z"/></svg></span>'});
  const host=fragment.content.firstElementChild;
  host.removeAttribute('data-theme-host-id');
  host.style.cssText='transition:none;position:fixed;left:12px;top:60px';
  original.parentElement.append(host);
  const color=hex=>({kind:'literal',hex});
  const scheme=resolveScheme({local:{id:'ink',revision:'test',palette:[],omitCanvasBase:false,
    roles:{text:color('#172033'),muted:color('#000000cc')},surfaces:[]}});
  const literal=hex=>({kind:'solid',color:color(hex)});
  const gradient={kind:'gradient',geometry:{kind:'linear',angle:90},stops:[{at:0,color:color('#000000')},{at:1,color:color('#ffffff')}]};
  const image={kind:'image',picId:'probe',fit:'cover',position:[.5,.5]};
  const muted=document.createElement('span');muted.dataset.nextInk='muted';muted.textContent='次字';host.append(muted);
  const body=host.querySelector('[data-next-ink=body]'),icon=host.querySelector('[data-next-ink=icon]'),path=icon.querySelector('path');
  const read=()=>{
    const s=getComputedStyle(host);
    return {body:getComputedStyle(body).color,muted:getComputedStyle(muted).color,icon:getComputedStyle(path).fill,
      edge:s.borderTopColor,width:s.borderTopWidth,style:s.borderTopStyle,shadow:s.boxShadow,
      plate:getComputedStyle(body).backgroundColor,iconPlate:getComputedStyle(icon).backgroundColor,
      visible:path.getBoundingClientRect().width>0,background:s.backgroundColor,image:s.backgroundImage};
  };
  const rows=[];
  const normalize=value=>{const el=document.createElement('i');el.style.color=value;return el.style.color};
  try{
    for(const [id,paint,state,fixed] of [
      ['gray',literal('#777777'),'default'],['light',literal('#bbbbbb'),'hover'],['blue',literal('#0000ff'),'active'],
      ['image',image,'disabled'],['gradient',gradient,'default'],['manual',literal('#777777'),'default','#787878'],
      ['restore',literal('#ffffff'),'default']
    ]){
      host.disabled=state==='disabled';
      const key={viewId:'proof',hostId:'header.button',instanceId:'probe'};
      const surface=resolveSurface(key,undefined,{hostId:key.hostId,base:{layers:[{id,paint}],fixedInk:fixed?color(fixed):undefined}},
        state,{urlOf:()=>'/favicon.ico'},scheme);
      const plan=bindRenderParts(compilePlan(surface,{controlKind:'button'}),[{kind:'body',target:body},{kind:'muted',target:muted},{kind:'icon',target:icon}]);applyPlan(host,plan);
      const actual=read();
      for(const region of ['body','muted','icon','edge']){
        const expected=normalize(plan.vars['--next-surface-'+region+'-ink']);
        if(actual[region]!==expected)throw Error(JSON.stringify({id,region,expected,actual}));
      }
      rows.push({id,state,actual,ink:surface.ink,samples:surface.samples});
    }
  }finally{clearPlan(host);host.remove();}
  return rows;
}
export async function verifyControlInk({evaluate}){
  const rows=await evaluate('('+controls.toString()+')()');
  for(const {id,actual,ink} of rows){
    assert.ok(actual.visible&&actual.style==='solid'&&parseFloat(actual.width)>0,id);
    if(id==='manual'){assert.equal(ink.body.status,'risk');assert.equal(actual.body,'rgb(120, 120, 120)');continue;}
    assert.ok(ink.body.minimum>=4.5&&ink.icon.minimum>=3&&ink.edge.minimum>=3,id);
    if(id==='gray')assert.equal(actual.body,'rgb(0, 0, 0)');
    if(id==='image'||id==='gradient'){
      assert.equal(actual.plate,'rgb(255, 255, 255)');assert.equal(actual.iconPlate,actual.plate);
      assert.match(actual.shadow,/inset/);
    }
    if(id==='restore'){
      assert.equal(actual.plate,'rgba(0, 0, 0, 0)');assert.equal(actual.iconPlate,actual.plate);
      assert.match(actual.muted,/rgba/);assert.doesNotMatch(actual.shadow,/inset/);
    }
  }
  return rows;
}

export async function verifyThemeAdoption(api){
  const {evaluate,send,ready,read,wait}=api;
  await enterOffice(api);
  await wait(()=>evaluate('__ui.game.state.totalFrames>1'),'progress missing',8000);
  await evaluate('(async()=>{__ui.commands.stop();await __ui.host.progress.persistProgress()})()');
  const before=await read();
  assert.ok(before.hasSave&&before.active&&before.persistedFrames>0);
  const revision=await evaluate("fetch('/__theme_current').then(r=>r.text())");
  assert.match(revision,/^41b776de/);
  for(let i=0;i<2;i++){
    const prev=await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});
    await ready(prev);
    const after=await read();
    assert.ok(await evaluate('!!__ui.themeSession'));
    assert.equal(after.adoptionId,before.adoptionId);
    assert.equal(after.active,before.active);
    assert.equal(after.selection.worldProgressId,before.selection.worldProgressId);
    assert.ok(after.liveFrames>=before.persistedFrames);
    console.log('v5 reload',i+1,revision,after.active,after.liveFrames,before.persistedFrames);
  }
}
