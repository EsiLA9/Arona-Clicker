/** Real Chromium UI; only the disposable setup modifies authored definitions
 * (released Base has no contrasting per-Spot card themes). Purchase, hover,
 * modal closing, editor and save interactions use native pointer hit tests. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {readVisibleControlEdge,assertVisibleControlEdge} from './theme-native-follow-proof.mjs';

const printer='base:spot:credit_printer', comms='base:spot:comms_terminal', recruit='base:spot:abydos_student_recruitment';
const credit='base:resource:credit', locked='base:spot:theme_consumer_locked', storyId='base:story:theme_consumer_proof',entryId='base:activestory:theme_consumer_proof';
const q=(attribute,value)=>'['+attribute+'='+JSON.stringify(value)+']';
export async function runThemeConsumerProof({send,evaluate,wait,clickVisible,watched}){
  const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),browser:await evaluate('({agent:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio})'),fixture:'Disposable GameInstance using Base, explicit authored card test colors/locked sample; native DOM and transaction commands, no persistent data',scenes:{},passed:false};
  const shot=async name=>writeFile('.test-artifacts/theme-consumer-'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const find=selector=>'document.querySelector('+JSON.stringify(selector)+')';
  const exists=selector=>evaluate('!!'+find(selector));
  const visual=async selector=>evaluate(`(()=>{
    const el=${find(selector)};if(!el)return null;
    const receipt=consumerProof.ctrl.themeSession.receipt(el), read=getComputedStyle(el);
    const plan=receipt?.effectivePlan??receipt?.plan;
    const normalize=value=>{const canvas=document.createElement('canvas').getContext('2d');canvas.fillStyle=value;return canvas.fillStyle;};
    const expected=k=>{const e=document.createElement('span');e.style.color=plan?.vars[k]||'';return e.style.color};
    const body=el.querySelector('[data-next-ink=body]'),visibleEdge=(${readVisibleControlEdge.toString()})(el,plan);
    return {key:receipt?.control?.key,output:receipt?.hasOutput,planKey:plan?.key,raw:plan?.vars['--ac-primary'],primary:normalize(read.getPropertyValue('--ac-primary')),
      state:receipt?.currentState,marker:el.dataset.nextSurfaceState,hover:el.matches(':hover'),color:read.color,background:read.backgroundColor,edge:visibleEdge.actual,edgeWidth:visibleEdge.width,visibleEdge,expectedEdge:expected('--next-surface-edge-ink'),actualBody:body?getComputedStyle(body).color:null,expectedBody:expected('--next-surface-body-ink'),childPaints:el.querySelectorAll('[data-next-decoration]').length};
  })()`);
  const nativeHover=async selector=>{
    const p=await evaluate(`(()=>{const el=${find(selector)};el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});
  };
  const fill=async(selector,value)=>evaluate(`(()=>{const input=${find(selector)};if(!input||input.disabled)throw Error('missing edit field');input.value=${JSON.stringify(value)};input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const rootPrimary=()=>evaluate("(()=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--ac-primary');return c.fillStyle;})()");
  try{
    await evaluate(`(async()=>{
      const [{defaultDatapack},{GameInstance},{UIController}]=await Promise.all([
        import('/src/arona-clicker/content/default-datapack.ts'),import('/src/arona-clicker/runtime/runtime-game-instance.ts'),import('/src/ui/controller/controller.ts')]);
      __ui.destroy();const root=document.querySelector('#app');root.replaceChildren();
      const base=structuredClone(defaultDatapack);
      const color=(id,hex)=>{
        const spot=base.spots.find(s=>s.id===id);spot.theme={tokens:{primary:hex},presentation:{hosts:[{id:'card',layers:[{kind:'solid',value:hex,opacity:.16}]}]}};
        if(spot.presentation?.default)spot.presentation.default.theme=spot.theme;
      };
      color(${JSON.stringify(printer)},'#97405e');color(${JSON.stringify(comms)},'#35816b');color(${JSON.stringify(recruit)},'#8054c2');
      const locked=structuredClone(base.spots.find(s=>s.id===${JSON.stringify(printer)}));locked.id=${JSON.stringify(locked)};locked.name='验收受限设施';locked.presentation={default:{name:locked.name,description:'锁定测试'}};locked.purchaseOptions[0].costs[0].amount={type:'const',value:99999999};locked.revealTriggers=[{reveal:'utility',condition:{target:'resource',key:'base:resource:credit',comparator:'>=',value:99999999}}];base.spots.push(locked);
      base.stories.push({id:${JSON.stringify(storyId)},initId:'base:init:schale_office',name:'配色验收试播',startContext:{type:'area',areaId:'base:area:schale_main'},stages:{one:{advance:'input'}},nodes:[{id:'page',type:'talklet',stageId:'one',content:{kind:'talk',speaker:'Hoshino',text:'配色验收消息'}}]});
      base.activeStories.push({id:${JSON.stringify(entryId)},storyId:${JSON.stringify(storyId)},availableInits:['base:init:schale_office'],activation:{kind:'active'},triggerCondition:{type:'AND',conditions:[]},replayable:true});
      const game=new GameInstance();game.init([base]);game.inits.startNewGame('base:init:schale_office');
      game.storyService.resetPlayback();game.mutations.changeResource(${JSON.stringify(credit)},1000,'adjustment');
      game.mutations.setSpotLevel(${JSON.stringify(recruit)},1);game.mutations.acquireCharacter('Hoshino','story');
      game.mutations.addEnhancement('base:enhancement:user-theme-editor');
      const events=[];game.eventBus.observe('spotLevelChanged',e=>events.push(e));game.eventBus.observe('resourceChanged',e=>events.push(e));
      const ctrl=new UIController(game,root);ctrl.mount();ctrl.commands.stop();ctrl.render();
      globalThis.consumerProof={ctrl,game,events,packName:base.name,packVersion:base.version};addEventListener('pagehide',()=>{ctrl.destroy();game.dispose();},{once:true});
    })()`);
    report.pack=await evaluate('({name:consumerProof.packName,version:consumerProof.packVersion})');
    await clickVisible('#theme-palette-btn'); await clickVisible('[data-theme-lab]'); await clickVisible('.theme-lab [data-pipeline=next]');
    await wait(()=>evaluate('consumerProof.ctrl.nextTheme&&document.documentElement.hasAttribute("data-theme-next")'),'Next did not switch');
    await clickVisible('.theme-lab [data-close]');
    const card=q('data-ui-spot-card',printer), sibling=q('data-ui-spot-card',comms), btn=q('data-upgrade',printer), lockedBtn=q('data-upgrade',locked);
    if(!await exists(card))await clickVisible('[data-column-action="tools:spot"]');
    await wait(async()=>Boolean((await visual(card))?.key),'printer has no plan');
    const first=await visual(card),second=await visual(sibling);
    assert.equal(first.primary,'#97405e');assert.equal(second.primary,'#35816b');assert.notDeepEqual(first.key,second.key);assert.ok(first.output&&second.output,'the two real cards must be themed surfaces');
    await nativeHover(btn);
    const hovered=await wait(async()=>{const info=await visual(btn);return info?.state==='hover'&&info;},'native hover did not produce hover plan');
    const disabled=await visual(lockedBtn);assert.equal(disabled?.state,'disabled');assert.equal(await evaluate(find(lockedBtn)+'.disabled'),true);
    assert.equal((await visual(sibling)).primary,second.primary);
    const statePaint=async(selector,state)=>{
      await nativeHover(selector);
      await wait(async()=>Boolean((await visual(selector))?.hover),'state pointer target missing: '+selector,6000);
      await new Promise(resolve=>setTimeout(resolve,350));
      const result=await visual(selector);
      assert.equal(result.state,state,'combined hover precedence');
      assert.ok(result.output&&result.expectedBody&&result.expectedEdge,'missing real state paint');
      assert.equal(result.actualBody,result.expectedBody,'real state body does not match committed plan');
      assertVisibleControlEdge(result.visibleEdge);
      return result;
    };
    const disabledHover=await statePaint(lockedBtn,'disabled');
    const activeTab='[data-column-action="tools:spot"]';
    const selected=await visual(activeTab);assert.equal(selected.state,'active');
    const activeHover=await statePaint(activeTab,'active');
    report.scenes.combinedStates={disabled:disabledHover,active:selected,activeHover};
    await shot('active-hover');
    const balances=()=>evaluate(`({level:consumerProof.game.getView().spotLevels[${JSON.stringify(printer)}],credit:consumerProof.game.getView().resources[${JSON.stringify(credit)}],events:consumerProof.events.length})`);
    const before=await balances();await clickVisible(btn);
    await wait(async()=> (await balances()).level===before.level+1,'purchase did not advance facility exactly once');
    const after=await balances();
    assert.equal(after.credit,before.credit-100);
    const purchaseEvents=await evaluate(`consumerProof.events.slice(${before.events}).filter(e=>e.type==='spotLevelChanged'&&e.spotId===${JSON.stringify(printer)})`);
    assert.equal(purchaseEvents.length,1);
    report.scenes.cards={first,second,hovered,disabled,purchase:{before,after,events:purchaseEvents}};
    await shot('cards');

    const gacha='[data-open-spot-gacha]';
    const origin=await visual(gacha);assert.ok(origin?.key);
    await clickVisible(gacha);await wait(()=>exists('.app-modal .modal-panel'),'Gacha native portal did not open');
    const modal=await wait(async()=>{const info=await visual('.app-modal .modal-panel');return info?.key&&info;},'body portal has no live receipt');
    assert.equal(modal.primary,origin.primary,'body-level modal lost opener colors');assert.ok(modal.output,'follow modal panel has no output');
    await shot('portal');await clickVisible('.app-modal .modal-close');
    await wait(async()=>!await exists('.app-modal .modal-panel'),'portal did not close');
    report.scenes.portal={origin,modal};

    const playerBefore=await rootPrimary(),beforeSave=await evaluate('JSON.stringify(consumerProof.game.state.userTheme)');
    await clickVisible('#theme-palette-btn');await clickVisible('[data-open-user-theme]');
    await wait(()=>exists('[data-user-theme-token=primary]'),'player theme editor not opened');
    await fill('[data-user-theme-token=primary]','#A64D81');
    await wait(async()=>await rootPrimary()==='#a64d81','player preview not applied');
    assert.equal(await evaluate('JSON.stringify(consumerProof.game.state.userTheme)'),beforeSave);
    await shot('player-preview');await clickVisible('.user-theme-modal .modal-close');
    await wait(async()=>await rootPrimary()===playerBefore,'cancel lost original theme');
    if(!await exists('[data-theme-float].open'))await clickVisible('#theme-palette-btn');
    await clickVisible('[data-open-user-theme]');await fill('[data-user-theme-token=primary]','#3A8D74');
    await clickVisible('[data-user-theme-save]');
    await wait(async()=>!await exists('.user-theme-modal')&&await rootPrimary()==='#3a8d74','player save not committed');
    const saved=await evaluate('({state:consumerProof.game.state.userTheme,customThemes:consumerProof.game.state.customThemes})');
    assert.ok(Object.values(saved.customThemes).some(t=>t.tokens.primary.toLowerCase()==='#3a8d74'));
    await shot('player-saved');report.scenes.playerTheme={beforeSave,saved,original:playerBefore,preview:'#a64d81',applied:'#3a8d74'};

    // Author playback uses a real sandbox and detached input; no persistent user data changes.
    const sandbox=await evaluate(`(()=>{
      const {game}=consumerProof;const before=JSON.stringify(game.state);
      const r=game.createStoryAuthoringPreview({stories:[],activeStories:[],passiveStories:[],passivePools:[]},{storyId:${JSON.stringify(storyId)}});
      if(!r.ok)throw Error(r.message);
      try{const next=r.preview.getProjection('next'),old=r.preview.getProjection('legacy');
        const raw={kind:next.themeInput?.sourceKind,scene:next.scene,key:next.themeInput?.local?.id,
          nextOldTokens:Object.keys(next.theme.tokens).length,legacyTokens:Object.keys(old.theme.tokens).length,
          beforeUnchanged:JSON.stringify(game.state)===before};return raw;
      }finally{r.preview.close();}
    })()`);
    assert.ok(sandbox.kind);assert.equal(sandbox.nextOldTokens,0);assert.ok(sandbox.legacyTokens>0);assert.equal(sandbox.beforeUnchanged,true);
    report.scenes.authorSandbox=sandbox;
    // Start a real authored Story through the domain command as fixture setup;
    // then perform actual mode switches with the live theme panel and compare
    // keyed history and message content rather than asserting on generated HTML.
    const started=await evaluate(`(()=>{
      const {ctrl,game}=consumerProof;game.storyService.resetPlayback();
      const result=ctrl.commands.startCardStory(${JSON.stringify(entryId)},null);ctrl.render();return result;
    })()`);
    assert.equal(started.success,true);
    await wait(()=>evaluate("document.body.innerText.includes('配色验收消息')"),'fixture Story talklet did not reach live UI');
    const history=()=>evaluate(`(()=>({
      messages:[...document.querySelectorAll('[data-flow-entry-key]')].map(x=>[x.getAttribute('data-flow-entry-key'),x.textContent.trim()]),
      storyLog:JSON.stringify(consumerProof.game.state.storyLog),bubbles:[...document.querySelectorAll('.chat-bubble')].map(x=>({text:x.textContent.trim(),key:consumerProof.ctrl.themeSession.receipt(x)?.control?.key,output:consumerProof.ctrl.themeSession.receipt(x)?.hasOutput})),
    }))()`);
    const beforeChat=await history();assert.ok(beforeChat.messages.some(x=>x[1].includes('配色验收消息')));
    assert.ok(beforeChat.bubbles.some(x=>x.key&&x.output&&x.text.includes('配色验收消息')));
    if(!await exists('[data-theme-float].open'))await clickVisible('#theme-palette-btn');
    await clickVisible('[data-theme-lab]');
    await clickVisible('.theme-lab [data-pipeline=legacy]');await wait(()=>evaluate('!consumerProof.ctrl.nextTheme'),'Legacy route did not switch');
    const legacyChat=await history();
    await clickVisible('.theme-lab [data-pipeline=next]');await wait(()=>evaluate('consumerProof.ctrl.nextTheme'),'Next route did not restore');
    await clickVisible('.theme-lab [data-close]');const restored=await history();
    assert.deepEqual(legacyChat.messages,beforeChat.messages);assert.deepEqual(restored.messages,beforeChat.messages);assert.equal(restored.storyLog,beforeChat.storyLog);
    report.scenes.chat={before:beforeChat,legacy:legacyChat,restored};
    await shot('chat');
    const errors=watched.filter(row=>row.exceptionDetails).length;assert.equal(errors,0);
    report.passed=true;
  }catch(error){report.error=String(error);report.page=await evaluate('document.body.innerText.slice(0,3000)').catch(()=>null);await shot('failure').catch(()=>{});throw error;}
  finally{await writeFile('.test-artifacts/theme-consumer-proof.json',JSON.stringify(report,null,2));}
}