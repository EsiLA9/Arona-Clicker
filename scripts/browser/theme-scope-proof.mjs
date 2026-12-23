/** Nine real authored configurations of the same production Spot controller.
 * No new author options or renderers are injected; the trusted image-card
 * template and existing gacha portal are used exactly as in the game. The
 * disposable GameInstance contains a cloned Base plus draft declarations. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const spot='base:spot:credit_printer',neighbor='base:spot:comms_terminal';
const card='[data-ui-spot-card='+JSON.stringify(spot)+']';
const other='[data-ui-spot-card='+JSON.stringify(neighbor)+']';
const button='[data-open-spot-gacha='+JSON.stringify(spot)+']';
const modal='.app-modal .modal-panel';
const red='#b52840';

async function mountCase(reach,mode,policyReach,spot,neighbor,reentry=false){
  const [{defaultDatapack},{GameInstance},{UIController}]=await Promise.all([
    import('/src/arona-clicker/content/default-datapack.ts'),
    import('/src/arona-clicker/runtime/runtime-game-instance.ts'),
    import('/src/ui/controller/controller.ts')]);
  if(globalThis.themeVIScope){
    themeVIScope.ctrl.destroy();themeVIScope.game.dispose();
  }else __ui.destroy();
  const root=document.querySelector('#app');root.replaceChildren();
  const base=structuredClone(defaultDatapack);
  const target=base.spots.find(row=>row.id===spot);
  const policy={mode,reach:policyReach};
  if(mode==='patch')policy.take=['background','backgroundEffect'];
  const theme={presentation:{hosts:[{
    id:'card',localTheme:{reach,roleColors:{primary:{kind:'literal',hex:'#b52840'}}},
    paintPolicy:policy,layers:[{kind:'image',value:'base:background(pic):hoshino',opacity:.5}],opacity:1
  }]}};
  if(reentry)theme.presentation.hosts.push({id:'card.action',paintPolicy:{mode:'follow',reach:reentry===true?'subtree':reentry}});
  target.theme=theme;
  if(target.presentation?.default)target.presentation.default.theme=theme;
  const sibling=base.spots.find(row=>row.id===neighbor);
  delete sibling.theme;delete sibling.colorGroupId;
  if(sibling.presentation?.default)delete sibling.presentation.default.theme;
  const game=new GameInstance();game.init([base]);game.inits.startNewGame('base:init:schale_office');
  game.storyService.resetPlayback();game.mutations.changeResource('base:resource:credit',1000,'adjustment');
  game.mutations.setSpotLevel(spot,1);
  game.mutations.addEnhancement('base:enhancement:user-theme-editor');
  const ctrl=new UIController(game,root);ctrl.mount();ctrl.commands.stop();ctrl.render();
  globalThis.themeVIScope={ctrl,game};
  return {pack:base.name,version:base.version,spot,draft:theme};
}

function visual(selector){
  const el=document.querySelector(selector),ctrl=themeVIScope.ctrl;
  if(!el)return null;
  const receipt=ctrl.themeSession.receipt(el),cs=getComputedStyle(el);
  const color=x=>{if(!x)return '';const ctx=document.createElement('canvas').getContext('2d');ctx.fillStyle=x;return ctx.fillStyle};
  const safe=x=>JSON.parse(JSON.stringify(x??null,(_k,v)=>v instanceof HTMLElement?{tag:v.tagName,id:v.id}:v instanceof Map?[...v]:v instanceof Set?[...v]:v));
  const title=el.querySelector('.mini-card-title,[data-next-ink=body]'),img=el.querySelector('[data-next-card-picture] img');
  const plan=receipt?.plan;
  return {key:receipt?.control?.key??null,output:receipt?.hasOutput??false,planKey:plan?.key??null,primary:color(cs.getPropertyValue('--ac-primary').trim()),
    planPrimary:color(plan?.vars['--ac-primary']),state:el.dataset.nextSurfaceState,status:el.matches(':hover'),
    color:cs.color,title:title?getComputedStyle(title).color:null,background:cs.backgroundColor,backgroundImage:cs.backgroundImage,
    edge:cs.borderTopColor,width:cs.borderTopWidth,opacity:cs.opacity,filter:cs.filter,
    picture:img?{url:img.currentSrc??img.src??null,display:getComputedStyle(img).display,visibility:img.checkVisibility(),opacity:getComputedStyle(img.closest('[data-next-card-picture]')).opacity,decoded:img.complete===true&&img.naturalWidth>0}:null,
    inline:el.style.cssText,vars:Object.keys(plan?.vars??{}),styles:Object.keys(plan?.styles??{}),attrs:plan?.attrs??{},
    children:plan?.children?.map(row=>({id:row.layerId,styles:Object.keys(row.styles)}))??[],
    fingerprint:plan?.fingerprint??null,control:safe(receipt?.control),sources:safe(receipt?.sourceChains),ownership:safe(receipt?.ownership),samples:safe(receipt?.samples),
    currentState:receipt?.currentState,committedState:receipt?.committedState,stateDriver:receipt?.stateDriver,
    ownBackground:el.hasAttribute('data-next-own-background')};
}
export async function runThemeScopeProof(api){
  const {evaluate,send,wait,clickVisible,watched}=api;
  const focus=process.env.ARONA_THEME_SCOPE_ONLY;
  const report={focused:focus??null,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),
    fixture:'Cloned Base in disposable GameInstance; author declaration differs only by reach and policy, native game controls; no persistent edits.',
    browser:await evaluate('({agent:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio})'),rows:[],policyRows:[],passed:false};
  const read=selector=>evaluate('('+visual.toString()+')('+JSON.stringify(selector)+')');
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const camera=async(name)=>{const path='.test-artifacts/theme-vi-scope-'+name+'.png';await writeFile(path,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));return path};
  async function openNext(){
    if(await evaluate("!document.querySelector('#theme-palette-btn')"))throw Error('actual theme control missing');
    await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');
    await wait(()=>evaluate('themeVIScope.ctrl.nextTheme&&document.documentElement.hasAttribute("data-theme-next")'),'Next pipeline switch missing');
    await clickVisible('.theme-lab [data-close]');await settle();
  }
  async function nativeHover(selector){
    const point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await settle();
    const hit=await evaluate(`document.elementFromPoint(${point.x},${point.y}).closest(${JSON.stringify(selector)})!==null`);
    assert.ok(hit,'native pointer missed real control');
  }
  try{
    for(const reach of ['self','group','subtree']){
      for(const mode of ['follow','patch','own']){
        if(focus&&focus!==reach+'-'+mode)continue;
        const row={reach,mode,policyReach:'self'};report.rows.push(row);
        row.workDraft=await evaluate('('+mountCase.toString()+')('+[reach,mode,row.policyReach,spot,neighbor].map(x=>JSON.stringify(x)).join(',')+')');
        await openNext();
        if(!await read(card))await clickVisible('[data-column-action="tools:spot"]');
        await wait(async()=>Boolean((await read(card))?.key),'real card missing receipt');
        if(mode!=='follow')await wait(async()=>Boolean((await read(card))?.picture?.decoded),'self background image failed to decode',6000);
        row.root=await read('html');row.card=await read(card);row.sibling=await read(other);
        row.button=await read(button);
        row.beforeScreenshot=await camera(reach+'-'+mode+'-card');
        assert.ok(row.root.primary&&row.root.primary!==red,'need distinct real main color');
        assert.equal(row.sibling.primary,row.root.primary,'adjacent card received local color');
        if(mode!=='own')assert.equal(row.card.primary,red,'card local color not shown');
        else {
          assert.deepEqual(row.card.vars,[],'own card received full theme variables');
          assert.deepEqual(row.card.styles,[],'own card received theme styles');
        }
        if(mode!=='follow'){
          assert.ok(row.card.ownBackground,'trusted self-paint background not active');
          assert.ok(row.card.picture?.visibility&&row.card.picture.decoded,'trusted image is not actually visible and decoded');
          assert.equal(row.card.children.filter(ch=>ch.id==='@stack').length,0,'background double painted');
        }
        assert.equal(row.button.primary,reach==='self'?row.root.primary:red,'same group button primary');
        await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});
        await settle();
        await evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(other)});const rows=[];const observer=new MutationObserver(r=>rows.push(...r));observer.observe(node,{subtree:true,attributes:true,attributeOldValue:true,childList:true});globalThis.__themeVIWatch={rows,observer};})()`);
        await nativeHover(button);
        row.hover=await read(button);row.siblingAfterHover=await read(other);
        row.siblingObserved=await evaluate(`(()=>{
          const {rows,observer}=__themeVIWatch;rows.push(...observer.takeRecords());observer.disconnect();delete globalThis.__themeVIWatch;
          const numericShape=text=>text.replace(/[-+]?\\d+(?:\\.\\d+)?/g,'#');
          return rows.map(r=>{
            const added=[...r.addedNodes].map(n=>({type:n.nodeType,text:n.textContent})),removed=[...r.removedNodes].map(n=>({type:n.nodeType,text:n.textContent}));
            const el=r.target instanceof Element?r.target:r.target.parentElement;
            const pureYield=r.type==='childList'&&el?.matches('.mini-yield[data-spot-yield]')&&added.length>0&&removed.length>0
              &&[...added,...removed].every(n=>n.type===Node.TEXT_NODE)
              &&numericShape(added.map(n=>n.text).join(''))===numericShape(removed.map(n=>n.text).join(''));
            return {type:r.type,attribute:r.attributeName,old:r.oldValue,now:r.attributeName?r.target.getAttribute(r.attributeName):null,target:el?.outerHTML?.slice(0,250),added,removed,businessYieldText:!!pureYield};
          });
        })()`);
        // The production resource label may be written by the engine timer.
        // Keep it as evidence, exclude only identical/numeric text-only
        // replacements in that specific label, never attributes or elements.
        row.siblingBusinessWrites=row.siblingObserved.filter(r=>r.businessYieldText);
        row.siblingWrites=row.siblingObserved.filter(r=>!r.businessYieldText);
        assert.ok(row.hover.status,'real pointer hover is missing');
        // Check only after portal evidence is captured; on failure keep the exact record.
        await clickVisible(button);
        row.portal=await wait(async()=>{const r=await read(modal);return r?.key&&r},'actual body portal was not opened');
        row.wrapper=await read('.app-modal');
        row.portalOpener=await evaluate(`(()=>{const o=themeVIScope.ctrl.modal.presentationOpener(document.querySelector('.app-modal'));return o?{html:o.outerHTML.slice(0,900),connected:o.isConnected,receipt:themeVIScope.ctrl.themeSession.receipt(o)?.control?.key}:null})()`);
        assert.ok(row.wrapper.key&&row.portalOpener?.receipt,'modal relation missing');assert.deepEqual(row.wrapper.control.themeParent,row.portalOpener.receipt,'opener must be the real instance');assert.deepEqual(row.portal.control.backingParent,row.wrapper.key,'panel needs actual scrim backing');assert.equal(row.wrapper.samples.confidence,'unknown');assert.deepEqual(row.wrapper.vars,[]);assert.deepEqual(row.wrapper.styles,[]);assert.equal(row.wrapper.children.length,0);
        assert.equal(row.portal.primary,reach==='subtree'?red:row.root.primary,'cross-group portal scope mismatch');
        const last=modal+' [data-next-host-id],'+modal+' [data-theme-host-id]';
        row.portalEnd=await read(last);
        if(row.portalEnd?.key)assert.equal(row.portalEnd.primary,row.portal.primary,'portal descendant primary');
        row.portalScreenshot=await camera(reach+'-'+mode+'-modal');
        await clickVisible('.app-modal .modal-close');
        assert.equal(row.siblingWrites.length,0,'hover writes unrelated card '+JSON.stringify(row.siblingWrites));
        for(const k of ['primary','color','background','edge'])assert.equal(row.siblingAfterHover[k],row.sibling[k],'hover changed unrelated card computed '+k);
        await wait(async()=>!await read(modal),'actual portal close failed');
        if(mode==='own'){
          row.ownBefore=await read(card);
          await evaluate(`(async()=>{const {defaultRecipe}=await import('/src/engine/theme-next/recipe-params.ts');themeVIScope.ctrl.requestThemeRecipe(defaultRecipe,[{id:'proof-blue',color:{kind:'literal',hex:'#006d82'},role:'primary'}]);})()`);
          await settle();
          row.newRoot=await read('html');row.ownAfter=await read(card);
          assert.notEqual(row.newRoot.primary,row.root.primary,'root recipe test did not change');
          const paint=r=>[r.color,r.title,r.background,r.backgroundImage,r.edge,r.width,r.opacity,r.filter,r.picture,r.inline];
          assert.deepEqual(paint(row.ownAfter),paint(row.ownBefore),'unsubscribed own painted content changed with main theme');
          assert.deepEqual(row.ownAfter.vars,[]);assert.deepEqual(row.ownAfter.styles,[]);
        }
        console.log('Theme VI actual scope',reach,mode,row.root.primary,row.card.primary,row.button.primary,row.portal.primary);
      }
    }
    assert.equal(report.rows.length,focus?1:9);
    // Color reach remains subtree throughout. Only the independent painting
    // reach changes: own on same group, own through descendants, or a trusted
    // card-action reentry with an explicit scope. No new author renderer.
    for(const [policyReach,reentry] of (focus?[]:[['group',false],['subtree',false],['subtree',true],['subtree','self']])){
      const row={mode:'own',reach:'subtree',policyReach,reentry};report.policyRows.push(row);
      row.workDraft=await evaluate('('+mountCase.toString()+')('+['subtree','own',policyReach,spot,neighbor,reentry].map(x=>JSON.stringify(x)).join(',')+')');
      await openNext();
      if(!await read(card))await clickVisible('[data-column-action="tools:spot"]');
      await wait(async()=>Boolean((await read(card))?.key),'policy card missing');
      row.card=await read(card);row.button=await read(button);row.sibling=await read(other);
      assert.deepEqual(row.card.vars,[]);assert.deepEqual(row.card.styles,[]);
      if(reentry){assert.equal(row.button.primary,red,'allowed reentry lost continuing color');assert.ok(row.button.vars.length>0||row.button.styles.length>0,'declared reentry did not resume common painting');}
      else{assert.deepEqual(row.button.vars,[],'inherited own turned into full theme');assert.deepEqual(row.button.styles,[],'inherited own painted ordinary child');}
      if(!reentry){
        // A proven own renderer with no theme subscriptions owns native
        // pseudo-class changes. Theme must not even re-publish diagnostics.
        await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});await settle();
        const nativeSnapshot=async()=>({...await read(button),...await evaluate('({work:{...themeVIScope.ctrl.themeSession.work},cssom:{...__nativeOwnProof.counts},mutations:__nativeOwnProof.rows.length})')});
        await evaluate(`(()=>{
          const counts={insertRule:0,deleteRule:0,replace:0,replaceSync:0},originals={},rows=[];
          for(const k of Object.keys(counts)){
            originals[k]=CSSStyleSheet.prototype[k];
            if(typeof originals[k]==='function')CSSStyleSheet.prototype[k]=function(...args){counts[k]++;return originals[k].apply(this,args)};
          }
          const observer=new MutationObserver(entries=>rows.push(...entries));
          observer.observe(document.querySelector(${JSON.stringify(button)}),{attributes:true,subtree:true,childList:true});
          globalThis.__nativeOwnProof={counts,originals,rows,observer};
        })()`);
        try{
          const before=await nativeSnapshot();row.nativeState={before};
          await nativeHover(button);const hover=await nativeSnapshot();row.nativeState.hover=hover;
          await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});await settle();
          const after=await nativeSnapshot();row.nativeState.after=after;
          assert.equal(before.status,false);assert.equal(hover.status,true);assert.equal(after.status,false);
          assert.notEqual(hover.background,before.background,'native own hover did not visibly paint');
          assert.equal(after.background,before.background,'native own hover did not restore');
          assert.equal(hover.stateDriver,'native-css');assert.equal(hover.currentState,'hover');
          assert.equal(hover.committedState,before.committedState);assert.equal(after.currentState,before.currentState);
          for(const sample of [hover,after]){
            assert.deepEqual(sample.work,before.work,'native own state caused theme scheduling, solve or commit');
            assert.deepEqual(sample.cssom,before.cssom,'native own state changed CSSOM');
            assert.equal(sample.mutations,before.mutations,'native own state changed theme DOM');
            assert.equal(sample.fingerprint,before.fingerprint,'native own state replaced committed paint plan');
          }
        }finally{
          await evaluate('(()=>{const p=__nativeOwnProof;p.observer.disconnect();for(const [k,v] of Object.entries(p.originals))if(v)CSSStyleSheet.prototype[k]=v;delete globalThis.__nativeOwnProof})()');
        }
      }
      {
        await clickVisible(button);row.portal=await wait(async()=>{const info=await read(modal);return info?.key&&info},'policy exit portal');
        row.wrapper=await read('.app-modal');
        row.portalOpener=await evaluate(`(()=>{const o=themeVIScope.ctrl.modal.presentationOpener(document.querySelector('.app-modal'));return o?{html:o.outerHTML.slice(0,900),connected:o.isConnected,receipt:themeVIScope.ctrl.themeSession.receipt(o)?.control?.key}:null})()`);
        assert.ok(row.wrapper.key&&row.portalOpener?.receipt,'modal relation missing');assert.deepEqual(row.wrapper.control.themeParent,row.portalOpener.receipt);assert.deepEqual(row.portal.control.backingParent,row.wrapper.key);assert.equal(row.wrapper.samples.confidence,'unknown');assert.deepEqual(row.wrapper.vars,[]);assert.deepEqual(row.wrapper.styles,[]);assert.equal(row.wrapper.children.length,0);
        assert.equal(row.wrapper.ownership.mode,policyReach==='subtree'&&reentry!==true?'own':'follow','overlay paint ownership');
        assert.equal(row.portal.ownership.mode,row.wrapper.ownership.mode,'panel paint ownership');
        assert.ok(row.portal.sources.colors.some(s=>s.owner.hostId==='card'),'logical card color source lost');
        if(row.portal.ownership.mode==='own'){assert.deepEqual(row.portal.vars,[]);assert.deepEqual(row.portal.styles,[]);}
        else assert.equal(row.portal.primary,red,'color subtree or policy group exit lost source');
        row.portalScreenshot=await camera('policy-'+policyReach+'-'+reentry+'-modal');
        await clickVisible('.app-modal .modal-close');
      }
      row.screenshot=await camera('policy-'+policyReach+'-'+reentry);
    }
    assert.equal(watched.filter(row=>row.exceptionDetails).length,0);
    report.passed=!focus;report.focusedPassed=Boolean(focus);
  }catch(error){report.error=String(error);report.page=await evaluate('document.body.innerText.slice(0,2500)').catch(()=>null);await camera('failure').catch(()=>{});throw error;}
  finally{
    await evaluate('(()=>{themeVIScope?.ctrl.destroy();themeVIScope?.game.dispose();delete globalThis.themeVIScope})()').catch(()=>{});
    await writeFile('.test-artifacts/theme-vi-scope.json',JSON.stringify(report,null,2));
  }
}
