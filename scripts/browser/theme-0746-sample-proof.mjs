/** Import the actual 0746 archive into a new isolated browser and exercise the production UI. */
import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';
import {verifyNativeFollowButton} from './theme-native-follow-proof.mjs';

export async function runThemeSampleProof(api){
  const {send,evaluate,wait,clickVisible,ready,read,receiveFileChooser,watched}=api;
  const mod='theme-controls-0746-proof',id=mod+'@1.0.0',init=mod+':init:gallery',area=mod+':area:gallery',pool='base:gachapool:regular',q=JSON.stringify;
  const archive=resolve('ai/initiatives/theme-controls/examples/0746-gallery/theme-controls-0746-proof.zip');
  const report={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),archive,sha256:createHash('sha256').update(await readFile(archive)).digest('hex'),browser:await evaluate('({agent:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio})'),rows:[],screenshots:[],passed:false};
  const visible=s=>evaluate('Array.from(document.querySelectorAll('+q(s)+')).some(e=>!e.disabled&&e.getBoundingClientRect().width>0&&e.checkVisibility())');
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,240))))');
  const camera=async name=>{const f='.test-artifacts/theme-0746-sample-'+name+'.png';await writeFile(f,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));report.screenshots.push(f)};
  const action=n=>'[data-modal-action='+q(n)+']';
  async function openPack(){
    if(!await visible('[data-editor-workspace-action="back"]')){
      await clickVisible('#world-editor-launch');
      if(!await visible('[data-editor-workspace-action="back"]'))await clickVisible('[data-editor-workspace-action="mode"]');
    }
    if(!await visible('[data-pack-import]'))await clickVisible('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
  }
  async function leave(){
    if(await visible('[data-editor-workspace-action="back"]')){
      await clickVisible('[data-editor-workspace-action="back"]');
      if(await visible(action('return-current-workspace')))await clickVisible(action('return-current-workspace'));
    }
  }
  async function switchTo(next){
    if(await evaluate('__ui.nextTheme')===next)return;
    if(!await visible('[data-theme-float].open [data-theme-lab]'))await clickVisible('#theme-palette-btn');
    await clickVisible('[data-theme-lab]');
    await clickVisible('.theme-lab [data-pipeline="'+(next?'next':'legacy')+'"]');
    await wait(()=>evaluate('__ui.nextTheme === '+next+' && document.documentElement.hasAttribute("data-theme-next")==='+next),'switch not applied');
    await clickVisible('.theme-lab [data-close]');
    if(await visible('[data-theme-float].open [data-theme-float-close]'))await clickVisible('[data-theme-float].open [data-theme-float-close]');
    await settle();
  }
  const counters=()=>evaluate('__ui.game.gachaService.countersOf('+q(pool)+')');
  const balance=()=>evaluate("__ui.game.getView().resources['base:resource:pyroxene']??0");
  const card=key=>'[data-ui-spot-card='+q(mod+':spot:'+key)+']',gacha=key=>'[data-open-spot-gacha='+q(mod+':spot:'+key)+']';
  const receipt=s=>evaluate('(()=>{const el=document.querySelector('+q(s)+');if(!el)return null;const r=__ui.themeSession.receipt(el),c=getComputedStyle(el);const plan=r?.plan;const color=value=>{if(!value)return "";const ctx=document.createElement("canvas").getContext("2d");ctx.fillStyle=value;return ctx.fillStyle;};return {key:r?.control?.key??null,output:r?.hasOutput??false,planKey:plan?.key??null,backing:r?.control?.backingParent??null,themeParent:r?.control?.themeParent??null,samples:r?.samples??null,children:plan?.children?.length??0,owner:r?.ownership?.mode??null,vars:Object.keys(plan?.vars??{}),styles:Object.keys(plan?.styles??{}),primary:color(c.getPropertyValue("--ac-primary").trim()),background:c.backgroundColor,color:c.color,control:r?.control?.key??null,sourceOwners:r?.sourceChains?.colors.map(s=>s.owner.hostId)??[]};})()');
  async function clearMovement(){
    for(let i=0;i<100;i++){
      if(!await evaluate('__ui.game.story.isBlockingMovement()'))return;
      for(const s of ['[data-story-choice]:not([disabled])','[data-story-card-token]:not([aria-disabled="true"])','button[data-send]:not([disabled])'])if(await visible(s)){await clickVisible(s);break;}
      await settle();
    }
    throw Error('story movement not released through real visible controls');
  }
  async function visitInit(target,retirePrevious=false){
    await clearMovement();
    await clickVisible('[data-topbar-action="world-lines"]');
    if(await visible('[data-park-current-init]')) await clickVisible('[data-park-current-init]');
    await wait(()=>evaluate('!__ui.game.state.activeInit'),'park failed');
    if(retirePrevious){
      await clickVisible('[data-retire-init='+q(init)+']');
      await clickVisible(action('retire-run'));
      await wait(()=>evaluate('!__ui.game.state.initSnapshots?.['+q(init)+']'),'test gallery round not retired');
      await settle();await camera('retired-gallery');
    }
    if(await visible('[data-selector-init-overview-back]'))await clickVisible('[data-selector-init-overview-back]');
    const node='[data-init-select='+q(target)+']';
    await wait(()=>evaluate('!!document.querySelector('+q(node)+')'),'world graph missing '+target);
    await evaluate('document.querySelector('+q(node)+').focus()');
    for(const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    if(await visible('[data-init-purchase='+q(target)+']'))await clickVisible('[data-init-purchase='+q(target)+']');
    await clickVisible('[data-init='+q(target)+']:not([data-init-confirm])');
    await clickVisible('[data-init='+q(target)+'][data-init-confirm]');
    await wait(()=>evaluate('__ui.game.state.activeInit==='+q(target)),'real world not entered '+target);
    await settle();
  }
  try{
    await enterOffice(api);await clearMovement();await openPack();
    assert.equal(await visible('[data-pack-select='+q(id)+']'),false,'sample unexpectedly auto-installed');
    await send('Page.setInterceptFileChooserDialog',{enabled:true});const chooser=receiveFileChooser();
    await clickVisible('[data-pack-import]');await send('DOM.setFileInputFiles',{backendNodeId:await chooser,files:[archive]});
    await send('Page.setInterceptFileChooserDialog',{enabled:false});
    await clickVisible(action('confirm-import'));
    await clickVisible('[data-pack-select='+q(id)+']');
    await clickVisible('[data-pack-enabled-toggle='+q(id)+']');
    await clickVisible('[data-pack-apply]');await clickVisible(action('apply-datapack'));
    await wait(()=>evaluate('__ui.game.world.inits.has('+q(init)+')'),'import adoption did not reach game');
    report.import=await read();await camera('adopted');await leave();
    await visitInit(init);
    assert.equal(await evaluate('__ui.game.state.currentAreaId'),area);
    assert.ok(await balance()>=1200,'sample initial reward not granted');
    await switchTo(true);
    if(!await visible(card('own-subtree')))await clickVisible('[data-column-action="tools:spot"]');
    report.nativeFollow=await verifyNativeFollowButton(api,'__ui.themeSession','#theme-palette-btn');
    const cases=[];
    for(const reach of ['self','group','subtree'])for(const mode of ['follow','patch','own'])cases.push({key:reach+'-'+mode,reach,expected:'follow'});
    cases.push({key:'own-group',reach:'subtree',expected:'follow'},{key:'own-subtree',reach:'subtree',expected:'own'},{key:'reconnect-subtree',reach:'subtree',expected:'follow'},{key:'reconnect-self',reach:'subtree',expected:'own'});
    for(const c of cases){
      if(!await visible(gacha(c.key)))await clickVisible('[data-upgrade='+q(mod+':spot:'+c.key)+']');
      await wait(()=>visible(gacha(c.key)),'unlocked card lacks recruit '+c.key);
      const row={...c,root:await receipt('html'),card:await receipt(card(c.key)),button:await receipt(gacha(c.key)),neighbor:await receipt(card('control'))};
      if(['self-follow','group-patch','own-subtree'].includes(c.key))await camera(c.key+'-card');
      await clickVisible(gacha(c.key));await settle();
      const panel=await receipt('.app-modal .modal-panel'),overlay=await receipt('.app-modal');
      assert.ok(panel?.key&&overlay?.key,c.key+' missing live modal receipts');
      assert.equal(panel.owner,c.expected,c.key);assert.equal(overlay.owner,c.expected,c.key);
      assert.deepEqual(panel.backing,overlay.key,'panel should sample the actual scrim');assert.deepEqual(overlay.themeParent,row.button.key,'portal must preserve the real opener');assert.equal(overlay.samples.confidence,'unknown');assert.deepEqual(overlay.vars,[]);assert.deepEqual(overlay.styles,[]);assert.equal(overlay.children,0);
      assert.ok(panel.sourceOwners.includes('card')||c.reach!=='subtree','logical card source missing');
      if(c.expected==='own'){assert.deepEqual(panel.vars,[]);assert.deepEqual(panel.styles,[]);}
      else { assert.ok(panel.output,'follow panel missing output');assert.equal(panel.primary,c.reach==='subtree'?'#b52840':row.root.primary,c.key+' portal color'); }
      row.panel=panel;row.overlay=overlay;
      await clickVisible('.app-modal [data-gacha-scope-switch] [data-scope="global"]');
      assert.equal(await visible('.app-modal [data-scope-panel="global"]'),true);
      assert.equal(await evaluate(`__ui.themeSession.receipt(document.querySelector('.app-modal [data-scope="global"]')).currentState`),'active');
      await clickVisible('.app-modal [data-gacha-scope-switch] [data-scope="own"]');
      assert.equal(await visible('.app-modal [data-scope-panel="own"]'),true);
      assert.equal(await evaluate(`__ui.themeSession.receipt(document.querySelector('.app-modal [data-scope="own"]')).currentState`),'active');
      await settle();
      if(c.key==='own-subtree'){
        const before=await counters(),amountBefore=await balance();
        await clickVisible('.app-modal [data-scope-panel="own"] [data-gacha='+q(pool)+'][data-gacha-count="1"]');
        await wait(async()=>(await counters()).pulls===before.pulls+1,'one recruit did not settle');await settle();
        row.draw={before,after:await counters(),amountBefore,amountAfter:await balance(),afterReplacement:await receipt('.app-modal .modal-panel')};
        assert.equal(row.draw.amountAfter,amountBefore-120,'actual debit');assert.equal(row.draw.after.pulls-row.draw.before.pulls,1,'one business draw');
        assert.equal(row.draw.afterReplacement.owner,'own');
      }
      await camera(c.key);await clickVisible('.app-modal .modal-close');await settle();
      await clickVisible(gacha(c.key));await settle();
      assert.equal((await receipt('.app-modal .modal-panel')).owner,c.expected);
      await clickVisible('.app-modal .modal-close');report.rows.push(row);
      console.log('0746 imported sample:',c.key,'portal',panel.owner,panel.primary);
    }
    await switchTo(false);await clickVisible(gacha('own-subtree'));await settle();await camera('legacy');await clickVisible('.app-modal .modal-close');
    await switchTo(true);
    const beforeSave=await read();
    await clickVisible('[data-service="settings"]');await clickVisible('[data-service="saves"]');await clickVisible('#save-game');
    report.saved=await wait(async()=>{const after=await read();return after.save>beforeSave.save&&after;},'actual save command did not durably record the draw');
    await clickVisible('[data-service="game"]');await settle();
    const previous=await evaluate('performance.timeOrigin');await send('Page.reload',{ignoreCache:true});await ready(previous);
    await wait(()=>evaluate('__ui.game.state.currentAreaId==='+q(area)),'gallery did not restore');
    await switchTo(true);
    if(!await visible(card('own-subtree')))await clickVisible('[data-column-action="tools:spot"]');
    await clickVisible(gacha('own-subtree'));await settle();
    report.afterReload=await receipt('.app-modal .modal-panel');assert.equal(report.afterReload.owner,'own');
    report.reloadedDraw={counters:await counters(),balance:await balance()};
    const originalDraw=report.rows.find(row=>row.key==='own-subtree').draw;
    assert.deepEqual(report.reloadedDraw.counters,originalDraw.after,'reloading the actual round changed draw counters');
    assert.equal(report.reloadedDraw.balance,originalDraw.amountAfter,'reloading the actual round changed draw balance');
    await camera('reload');await clickVisible('.app-modal .modal-close');
    await switchTo(false);await visitInit('base:init:schale_office',true);
    await openPack();await settle();await clickVisible('[data-pack-select='+q(id)+']');await settle();
    const disabledRow='[data-pack-list="disabled"] [data-pack-select='+q(id)+']';
    await clickVisible('[data-pack-enabled-toggle='+q(id)+']');
    await wait(()=>visible(disabledRow),'toggle did not move the sample to the disabled lane');await settle();
    const beforeDisable=await read();
    await clickVisible('[data-pack-apply]');await clickVisible(action('apply-datapack'));
    const disable=await wait(async()=>await evaluate('!__ui.game.world.inits.has('+q(init)+')')?'adopted':await visible('[data-workbench-apply-failure]')?'refused':null,'disable outcome unavailable');
    if(disable==='refused'){
      // An already used content package can retain global unlocks even after retirement.
      // Record the normal refusal; only this disposable browser profile may start afresh.
      const reason=await evaluate('document.querySelector("[data-workbench-apply-detail]")?.textContent');
      const summary=await evaluate('document.querySelector("[data-workbench-apply-failure]")?.textContent');
      assert.match(summary,/不能接着当前进度玩/,'unexpected error is not a compatibility refusal');
      assert.equal((await read()).adoptionId,beforeDisable.adoptionId,'refusal changed committed adoption');
      report.disableRefusal={reason,summary,beforeDisable};await camera('disable-refusal');
      await clickVisible(action('review-adoption'));await clickVisible('[data-pack-application-options] > summary');
      await clickVisible(action('review-datapack-new'));await clickVisible(action('apply-datapack-new'));
      await wait(()=>evaluate('!__ui.game.world.inits.has('+q(init)+')'),'isolated new game did not disable the sample');
      report.restoreMethod='new-game-in-disposable-profile';
    }else report.restoreMethod='resume-existing-office';
    report.restored=await read();await camera('disabled');
    assert.equal(watched.filter(row=>row.exceptionDetails).length,0);report.passed=true;
  }catch(error){report.error=String(error);report.page=await evaluate('document.body.innerText.slice(0,4000)').catch(()=>null);await camera('failure').catch(()=>{});throw error;}
  finally{await writeFile('.test-artifacts/theme-0746-sample.json',JSON.stringify(report,null,2));}
}
